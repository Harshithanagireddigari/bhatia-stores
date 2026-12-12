import { NextResponse } from "next/server";
import { db } from "@/db";
import { deliveryAssignments, orders } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { isRateLimited } from "@/lib/rate-limit";
import { dispatchOtpNotification } from "@/lib/otp-delivery";
import { eq } from "drizzle-orm";
import { getWhatsAppUrl } from "@/lib/whatsapp-sms";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }
  if (await isRateLimited(req, "delivery-send-otp", 15, 15 * 60_000)) {
    return NextResponse.json({ error: "Too many OTP requests. Please try again later." }, { status: 429 });
  }

  try {
    const { orderId, assignmentId } = await req.json();

    if (!orderId) {
      return NextResponse.json({ error: "orderId is required" }, { status: 400 });
    }

    const orderRes = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
    if (!orderRes[0]) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    const order = orderRes[0];

    let asgn = null;
    if (assignmentId) {
      const res = await db.select().from(deliveryAssignments).where(eq(deliveryAssignments.id, assignmentId)).limit(1);
      asgn = res[0] || null;
    }
    if (!asgn) {
      const res = await db.select().from(deliveryAssignments).where(eq(deliveryAssignments.orderId, orderId)).limit(1);
      asgn = res[0] || null;
    }

    let otp = asgn?.deliveryOtp;
    if (!otp || otp.trim().length !== 4) {
      otp = Math.floor(1000 + Math.random() * 9000).toString();
      if (asgn) {
        await db.update(deliveryAssignments).set({ deliveryOtp: otp, updatedAt: new Date() }).where(eq(deliveryAssignments.id, asgn.id));
      }
    }

    // Automatically deliver OTP directly to customer's Gmail/Email AND Phone SMS
    const delivery = await dispatchOtpNotification({
      email: order.customerEmail,
      phone: order.phone,
      name: order.customerName,
      otpCode: otp,
      purpose: "delivery",
      orderId,
    });

    const shortId = orderId.slice(0, 8).toUpperCase();
    const customerPhone = order.phone || "";
    const customerName = order.customerName || "Customer";

    const waMessage = `THE BHATIAS — DELIVERY VERIFICATION OTP\nHello ${customerName},\nYour Delivery OTP for Order #${shortId} is: ${otp}\nShare this 4-digit OTP directly with the delivery executive upon arrival.`;
    const whatsappLink = customerPhone ? getWhatsAppUrl(customerPhone, waMessage) : null;

    const sentVia: string[] = [];
    if (delivery.emailSent) sentVia.push(`Email (${order.customerEmail})`);
    if (delivery.smsSent) sentVia.push(`SMS (${customerPhone})`);
    if (delivery.whatsappSent) sentVia.push(`WhatsApp (${customerPhone})`);

    return NextResponse.json({
      success: true,
      otp,
      whatsappLink,
      customerPhone,
      customerEmail: order.customerEmail,
      channels: delivery,
      message:
        sentVia.length > 0
          ? `Delivery OTP ${otp} sent directly via ${sentVia.join(" & ")}!`
          : `Delivery OTP ${otp} ready for ${customerName}.`,
    });
  } catch (error) {
    console.error("Error sending delivery OTP:", error);
    return NextResponse.json({ error: "Failed to send OTP" }, { status: 500 });
  }
}
