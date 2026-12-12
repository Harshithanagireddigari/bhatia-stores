import { NextResponse } from "next/server";
import { db } from "@/db";
import { orders, orderItems, paymentOrders, storeSettings, offers, products } from "@/db/schema";
import { getSessionUser, isUserRestricted } from "@/lib/auth";
import { v4 as uuidv4 } from "uuid";
import { and, desc, eq, gt, gte, inArray, isNull, or } from "drizzle-orm";
import { createHmac, timingSafeEqual } from "node:crypto";
import { isRateLimited } from "@/lib/rate-limit";
import { sendOrderNotifications, sendLowStockAlertEmail } from "@/lib/order-email";
import { createShiprocketOrder, getShiprocketCredentials } from "@/lib/shiprocket";
import { notifyAdmin } from "@/lib/notifications";
import { sendCustomerOrderWhatsAppSMS } from "@/lib/whatsapp-sms";
import { calculateOrderPricing, getBillingSettings, type StoreControls } from "@/lib/order-pricing";
import { enqueueBackgroundTask } from "@/lib/task-queue";
import { recordRequestMetric } from "@/lib/monitoring";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const query = db.select().from(orders).orderBy(desc(orders.createdAt));

  if (user.role === "customer") {
    const all = await query;
    return NextResponse.json(all.filter((o) => o.userId === user.id));
  }

  // Admin sees all
  const all = await query;
  return NextResponse.json(all);
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    if (await isRateLimited(req, "order", 10, 15 * 60_000)) {
      return NextResponse.json({ error: "Too many order attempts. Please try again later." }, { status: 429 });
    }
    const {
      items,
      customerName,
      customerEmail,
      address,
      city,
      phone,
      paymentMethod,
      razorpayPaymentId,
      razorpayOrderId,
      razorpaySignature,
      couponCode,
    } = await req.json();

    if (user.role !== "admin") {
      const restricted = (await isUserRestricted(customerEmail)) || (await isUserRestricted(user.id)) || (await isUserRestricted(user.email));
      if (restricted) {
        return NextResponse.json(
          { error: "Your account is restricted from placing orders. Please contact support." },
          { status: 403 }
        );
      }
    }

    if (!Array.isArray(items) || !items.length || !customerName || !customerEmail || !address || !phone) {
      return NextResponse.json({ error: "All fields are required" }, { status: 400 });
    }

    // Phone validation
    const phoneClean = phone.replace(/\s/g, "");
    const phoneRegex = /^(\+91)?[6-9]\d{9}$/;
    if (!phoneRegex.test(phoneClean)) {
      return NextResponse.json(
        { error: "Invalid Indian phone number format (+91 followed by 10 digits starting with 6-9)" },
        { status: 400 }
      );
    }

    if (paymentMethod !== "razorpay" && paymentMethod !== "cod") {
      return NextResponse.json({ error: "Invalid payment method" }, { status: 400 });
    }

    const ids = items.map((item) => item?.productId).filter((id): id is string => typeof id === "string");
    if (ids.length !== items.length || new Set(ids).size !== ids.length) return NextResponse.json({ error: "Invalid cart" }, { status: 400 });
    const catalog = await db.select().from(products).where(inArray(products.id, ids));
    if (catalog.length !== items.length) return NextResponse.json({ error: "A product is no longer available" }, { status: 400 });
    const verifiedItems = items.map((item) => {
      const product = catalog.find((entry) => entry.id === item.productId)!;
      const quantity = Number(item.quantity);
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > product.stock) throw new Error("Invalid cart quantity");
      return { product, quantity };
    });
    const subtotal = verifiedItems.reduce((sum, item) => sum + Number(item.product.price) * item.quantity, 0);

    let discount = 0;
    if (typeof couponCode === "string" && couponCode.trim()) {
      const cleanCode = couponCode.trim().toUpperCase();
      const now = new Date();
      const validOffer = await db
        .select()
        .from(offers)
        .where(
          and(
            eq(offers.code, cleanCode),
            eq(offers.isActive, 1),
            or(isNull(offers.expiresAt), gte(offers.expiresAt, now))
          )
        )
        .limit(1);

      if (validOffer[0]) {
        const val = Number(validOffer[0].discountValue);
        discount = validOffer[0].discountType === "percent"
          ? (subtotal * val) / 100
          : val;
        discount = Math.min(subtotal, Math.max(0, discount));
      }
    }

    const storeControl = await db.select().from(storeSettings).where(eq(storeSettings.key, "store")).limit(1);
    const controls = (storeControl[0]?.value || {}) as StoreControls;
    const pricing = calculateOrderPricing({
      subtotal,
      discount,
      billing: getBillingSettings(controls),
    });
    const finalTotal = pricing.total;
    if (paymentMethod === "cod") {
      if (controls.codEnabled === false) return NextResponse.json({ error: "Cash on delivery is currently unavailable" }, { status: 400 });
      const codLimit = Number(controls.codLimit);
      if (Number.isFinite(codLimit) && codLimit > 0 && finalTotal > codLimit) return NextResponse.json({ error: `Cash on delivery is available up to ₹${codLimit}` }, { status: 400 });
    }
    if (paymentMethod === "razorpay" && controls.prepaidEnabled === false) {
      return NextResponse.json({ error: "Prepaid payments are currently unavailable" }, { status: 400 });
    }
    if (paymentMethod === "razorpay") {
      const razorpaySecret = process.env.RAZORPAY_KEY_SECRET;
      const razorpayKeyId = process.env.RAZORPAY_KEY_ID;
      if (!razorpaySecret || !razorpayKeyId) return NextResponse.json({ error: "Payments are not configured" }, { status: 503 });
      if (typeof razorpayOrderId !== "string" || typeof razorpayPaymentId !== "string" || typeof razorpaySignature !== "string") {
        return NextResponse.json({ error: "Payment verification failed" }, { status: 400 });
      }
      const intent = await db
        .select()
        .from(paymentOrders)
        .where(and(
          eq(paymentOrders.razorpayOrderId, razorpayOrderId),
          eq(paymentOrders.userId, user.id),
          eq(paymentOrders.status, "created"),
          gt(paymentOrders.expiresAt, new Date()),
        ))
        .limit(1);
      if (!intent[0] || intent[0].amountPaise !== Math.round(finalTotal * 100) || intent[0].currency !== "INR") {
        return NextResponse.json({ error: "Payment does not match this checkout" }, { status: 400 });
      }
      const expectedItems = intent[0].items as Array<{ productId: string; quantity: number; price: string }>;
      const hasMatchingItems = expectedItems.length === verifiedItems.length && expectedItems.every((item) =>
        verifiedItems.some((current) => current.product.id === item.productId && current.quantity === item.quantity && current.product.price === item.price),
      );
      if (!hasMatchingItems) return NextResponse.json({ error: "Payment does not match this checkout" }, { status: 400 });

      const expected = createHmac("sha256", razorpaySecret).update(`${razorpayOrderId}|${razorpayPaymentId}`).digest("hex");
      if (razorpaySignature.length !== expected.length || !timingSafeEqual(Buffer.from(razorpaySignature), Buffer.from(expected))) {
        return NextResponse.json({ error: "Payment verification failed" }, { status: 400 });
      }
      // Verify with Razorpay as well
      const Razorpay = require("razorpay");
      const razorpay = new Razorpay({ key_id: razorpayKeyId, key_secret: razorpaySecret });
      const payment = await razorpay.payments.fetch(razorpayPaymentId);
      if (
        payment.order_id !== razorpayOrderId ||
        payment.amount !== intent[0].amountPaise ||
        payment.currency !== intent[0].currency ||
        !["authorized", "captured"].includes(payment.status)
      ) {
        return NextResponse.json({ error: "Payment verification failed" }, { status: 400 });
      }
    }

    const orderId = uuidv4();

    await db.transaction(async (tx) => {
      if (paymentMethod === "razorpay") {
        const consumed = await tx
          .update(paymentOrders)
          .set({ status: "paid", razorpayPaymentId })
          .where(and(eq(paymentOrders.razorpayOrderId, razorpayOrderId), eq(paymentOrders.status, "created")))
          .returning({ id: paymentOrders.id });
        if (!consumed[0]) throw new Error("Payment has already been used");
      }
      await tx.insert(orders).values({
        id: orderId,
        userId: user.id,
        customerName,
        customerEmail,
        address,
        city: city || "",
        phone,
        status: "pending",
        total: finalTotal.toString(),
        razorpayPaymentId: paymentMethod === "cod" ? "cash_on_delivery" : razorpayPaymentId,
        razorpayOrderId: paymentMethod === "cod" ? null : razorpayOrderId,
      });

      for (const item of verifiedItems) {
        await tx.insert(orderItems).values({
          id: uuidv4(),
          orderId,
          productId: item.product.id,
          productName: item.product.name,
          quantity: item.quantity,
          price: item.product.price,
        });

        // Decrement product stock in DB
        const updatedStock = Math.max(0, item.product.stock - item.quantity);
        await tx.update(products).set({ stock: updatedStock }).where(eq(products.id, item.product.id));

        // Queue low-stock alert to owner asynchronously when stock < 10
        if (updatedStock < 10) {
          enqueueBackgroundTask(`low-stock-alert:${item.product.id}`, () =>
            sendLowStockAlertEmail({
              id: item.product.id,
              name: item.product.name,
              stock: updatedStock,
              image: item.product.image,
              price: item.product.price,
            })
          );
        }
      }
    });

    const created = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);

    // Dispatch customer/admin notifications and courier sync via bounded background queue
    enqueueBackgroundTask(`order-email:${orderId}`, () =>
      sendOrderNotifications({
        id: orderId,
        customerName,
        customerEmail,
        total: finalTotal.toString(),
        paymentMethod,
        address,
        city: city || "",
        phone,
        items: verifiedItems.map(({ product, quantity }) => ({ productName: product.name, quantity, price: product.price })),
      })
    );

    enqueueBackgroundTask(`admin-notify:${orderId}`, () =>
      notifyAdmin({
        type: "order_placed",
        title: `New Order #${orderId.slice(0, 8).toUpperCase()} Received`,
        message: `${customerName} placed a new ${paymentMethod.toUpperCase()} order worth ₹${finalTotal.toFixed(2)} (${verifiedItems.length} items).`,
        link: "/admin/orders",
        details: {
          orderId,
          customerName,
          customerEmail,
          phone,
          total: finalTotal,
          paymentMethod,
        },
      })
    );

    enqueueBackgroundTask(`whatsapp-sms:${orderId}`, () =>
      sendCustomerOrderWhatsAppSMS({
        phone,
        customerName,
        orderId,
        totalAmount: finalTotal.toFixed(2),
        itemsCount: verifiedItems.length,
        paymentMethod: paymentMethod === "cod" ? "Cash on Delivery" : "Online Prepaid",
        status: "confirmed",
        address,
        city: city || "",
      })
    );

    enqueueBackgroundTask(`shiprocket-push:${orderId}`, async () => {
      const creds = await getShiprocketCredentials();
      if (creds && creds.autoPush !== false) {
        const pincodeMatch = address.match(/\b\d{6}\b/);
        const shiprocketResult = await createShiprocketOrder({
          order_id: `BHATIA-${orderId.slice(0, 8).toUpperCase()}`,
          order_date: new Date().toISOString().replace("T", " ").substring(0, 19),
          billing_customer_name: customerName,
          billing_address: address,
          billing_city: city || "City",
          billing_pincode: pincodeMatch ? pincodeMatch[0] : "110001",
          billing_email: customerEmail,
          billing_phone: phone,
          payment_method: paymentMethod === "cod" ? "COD" : "Prepaid",
          sub_total: finalTotal,
          order_items: verifiedItems.map(({ product, quantity }) => ({
            name: product.name,
            sku: product.id.slice(0, 10),
            units: quantity,
            selling_price: Number(product.price),
          })),
        });

        if (shiprocketResult.success) {
          await db
            .update(orders)
            .set({
              shiprocketOrderId: shiprocketResult.shiprocketOrderId,
              shiprocketShipmentId: shiprocketResult.shipmentId,
              shiprocketAwbCode: shiprocketResult.awbCode || null,
              courierName: shiprocketResult.courierName || "Shiprocket Courier",
              status: "shipped",
            })
            .where(eq(orders.id, orderId));
        }
      }
    });

    recordRequestMetric("/api/orders", 12, 201);
    return NextResponse.json(created[0], { status: 201 });
  } catch (error) {
    console.error("Create order error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");

  try {
    if (status === "all") {
      await db.delete(orders);
      return NextResponse.json({ success: true, message: "All order history has been deleted." });
    } else if (status) {
      await db.delete(orders).where(eq(orders.status, status as any));
      return NextResponse.json({ success: true, message: `All ${status} orders have been deleted.` });
    }

    return NextResponse.json({ error: "Missing status parameter (use ?status=all or ?status=cancelled)" }, { status: 400 });
  } catch (err) {
    console.error("Delete orders error:", err);
    return NextResponse.json({ error: "Failed to delete orders" }, { status: 500 });
  }
}
