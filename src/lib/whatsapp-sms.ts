/**
 * Professional WhatsApp & SMS Messaging Service for Customer Orders & Status Updates
 */

export interface OrderMessageData {
  orderId: string;
  customerName: string;
  status: string;
  totalAmount: string;
  paymentMethod?: string;
  address?: string;
  city?: string;
  phone: string;
  deliveryOtp?: string;
}

export interface BOQMessageData {
  name: string;
  phone: string;
  projectType: string;
  city: string;
  estimatedBudget?: string | null;
  notes?: string | null;
}

/**
 * Generate a direct WhatsApp Web/App deep link pre-filled with customer details
 */
export function getWhatsAppUrl(phone: string, text: string): string {
  const cleanPhone = phone.replace(/[^0-9]/g, "");
  const formattedPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
  return `https://wa.me/${formattedPhone}?text=${encodeURIComponent(text)}`;
}

function getStatusCopy(status: string) {
  const normalized = status.trim().toLowerCase().replace(/\s+/g, "_");
  const messages: Record<string, { heading: string; body: string }> = {
    pending: { heading: "ORDER RECEIVED", body: "We have received your order and will review it shortly." },
    confirmed: { heading: "ORDER CONFIRMED", body: "Your order is confirmed. We are preparing it with care." },
    shipped: { heading: "ORDER DISPATCHED", body: "Your order is on its way. You can follow its progress from the tracking link below." },
    out_for_delivery: { heading: "OUT FOR DELIVERY", body: "Your order is with the delivery partner and is expected shortly." },
    delivered: { heading: "ORDER DELIVERED", body: "Your order has been marked as delivered. Thank you for shopping with us." },
    cancelled: { heading: "ORDER CANCELLED", body: "This order has been cancelled. Please reply here if you need any assistance." },
  };

  return messages[normalized] || {
    heading: `ORDER ${normalized.replace(/_/g, " ").toUpperCase()}`,
    body: "There is an update to your order.",
  };
}

/**
 * Generate Professional Formatted WhatsApp Message for Customer Orders
 */
export function formatOrderWhatsAppMessage({
  orderId,
  customerName,
  status,
  totalAmount,
  paymentMethod = "Cash on Delivery",
  address,
  city,
  deliveryOtp,
}: OrderMessageData): string {
  const shortId = orderId.slice(0, 8).toUpperCase();
  const statusCopy = getStatusCopy(status);
  const total = Number(totalAmount);
  const formattedTotal = Number.isFinite(total) ? total.toLocaleString("en-IN", { minimumFractionDigits: 2 }) : totalAmount;

  return `*THE BHATIAS*
Premium Hardware & Sanitaryware
------------------------------
*${statusCopy.heading}*

Hi *${customerName}*,
${statusCopy.body}

*ORDER SUMMARY*
Order number: *#${shortId}*
Final bill: *₹${formattedTotal}*
Payment: *${paymentMethod}*
${deliveryOtp ? `\n*DELIVERY VERIFICATION CODE*
*${deliveryOtp}*
Share this 4-digit code only when the delivery partner arrives.\n` : ""}${address ? `\n*DELIVERY ADDRESS*
${address}${city ? `, ${city}` : ""}\n` : ""}
*TRACK YOUR ORDER*
https://bhatia-stores.vercel.app/orders/${orderId}

Need help with delivery or installation? Reply to this chat or call +91 91204 35950.

_Thank you for choosing The Bhatias._`;
}

/**
 * Generate Professional Formatted WhatsApp Message for BOQ Project Quotes
 */
export function formatBOQQuoteWhatsAppMessage({
  name,
  projectType,
  city,
  estimatedBudget,
  notes,
}: BOQMessageData): string {
  return `🏛️ *THE BHATIAS — PROJECT & BOQ QUOTATION* 🏛️
─────────────────────────────
Dear *${name}*,

Thank you for requesting a project quotation with *The Bhatias Premium Hardware Store*!

📋 *Project Summary:*
• *Customer Name:* ${name}
• *Project Type:* ${projectType}
• *City / Location:* ${city}
${estimatedBudget ? `• *Estimated Budget:* ${estimatedBudget}\n` : ""}${notes ? `\n📝 *Your Notes:* "${notes}"\n` : ""}
Our technical experts have reviewed your project requirements and prepared custom trade pricing.

💬 *Next Steps:*
Please let us know your target delivery timeline or specific brand preferences (Jaguar, Kohler, Cera, Grohe), or let us know if you'd like a call from our project consultant.

*The Bhatias B2B & Project Team*`;
}

/**
 * Send Automated Order Confirmation via WhatsApp API / Gateway
 */
export async function sendCustomerOrderWhatsAppSMS({
  phone,
  customerName,
  orderId,
  totalAmount,
  itemsCount,
  status = "confirmed",
  paymentMethod,
  address,
  city,
  deliveryOtp,
}: {
  phone: string;
  customerName: string;
  orderId: string;
  totalAmount: string;
  itemsCount: number;
  status?: string;
  paymentMethod?: string;
  address?: string;
  city?: string;
  deliveryOtp?: string;
}) {
  const cleanPhone = phone.replace(/[^0-9]/g, "");
  const formattedPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;

  const messageText = formatOrderWhatsAppMessage({
    orderId,
    customerName,
    status,
    totalAmount,
    phone,
    paymentMethod,
    address,
    city,
    deliveryOtp,
  });

  // 1. WhatsApp Business API / Twilio WhatsApp Integration
  const whatsappApiUrl = process.env.WHATSAPP_API_URL;
  const whatsappToken = process.env.WHATSAPP_API_TOKEN;

  if (whatsappApiUrl && whatsappToken) {
    try {
      await fetch(whatsappApiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${whatsappToken}`,
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: formattedPhone,
          type: "text",
          text: { body: messageText },
        }),
      });
      console.log(`[WHATSAPP SENT] To ${formattedPhone} for Order #${orderId}`);
    } catch (err) {
      console.warn("WhatsApp API delivery error:", err);
    }
  }

  // 2. SMS Gateway Integration (Twilio / Fast2SMS / MSG91 / Webhook)
  const { sendDirectSmsOtp } = await import("@/lib/otp-delivery");
  const shortOrderId = orderId.slice(0, 8).toUpperCase();
  const smsBody = deliveryOtp
    ? `The Bhatias: Order #${shortOrderId} (${status.replace(/_/g, " ").toUpperCase()}) - Delivery OTP: ${deliveryOtp}. Share this code with your delivery partner.`
    : `The Bhatias: Order #${shortOrderId} (${status.replace(/_/g, " ").toUpperCase()}), Total Rs.${totalAmount}.`;
  await sendDirectSmsOtp({
    phone,
    message: smsBody,
    otpCode: deliveryOtp || "",
  });
}
