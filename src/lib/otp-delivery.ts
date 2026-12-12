import { sendLoginOtpEmail } from "@/lib/order-email";

export type OtpDeliveryChannels = {
  emailSent: boolean;
  smsSent: boolean;
  whatsappSent: boolean;
  emailProvider: string | null;
  smsProvider: string | null;
};

function escapeHtml(value: string) {
  return String(value || "").replace(/[&<>"']/g, (ch) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]!)
  );
}

export function normalizeIndianPhone(phone: string): { last10: string; e164: string } | null {
  const digits = String(phone || "").replace(/[^0-9]/g, "");
  if (digits.length < 10) return null;
  const last10 = digits.slice(-10);
  const e164 = digits.length === 10 ? `+91${last10}` : `+${digits}`;
  return { last10, e164 };
}

/**
 * Sends a direct email via Resend API with automatic sandbox fallback.
 */
async function sendDirectResendEmail(to: string, subject: string, html: string, text: string): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn("Email OTP skipped: RESEND_API_KEY is not configured.");
    return false;
  }

  let from = process.env.EMAIL_FROM || "Bhatia Stores <info@bhatiastores.com>";
  if (from.includes("@gmail.com")) {
    from = "Bhatia Stores <onboarding@resend.dev>";
  }

  try {
    let response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, html, text }),
    });

    if (!response.ok && response.status === 403 && from !== "Bhatia Stores <onboarding@resend.dev>") {
      response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: "Bhatia Stores <onboarding@resend.dev>", to: [to], subject, html, text }),
      });
    }

    if (!response.ok) {
      const errText = await response.text();
      console.error(`Resend OTP email error to ${to} (${response.status}): ${errText}`);
      return false;
    }
    return true;
  } catch (err) {
    console.error(`Failed to send OTP email to ${to}:`, err);
    return false;
  }
}

/**
 * Sends an SMS OTP directly to the user's phone number via configured SMS gateway
 * (Twilio, Fast2SMS, MSG91, or custom SMS_WEBHOOK_URL).
 */
export async function sendDirectSmsOtp({
  phone,
  message,
  otpCode,
}: {
  phone: string;
  message: string;
  otpCode: string;
}): Promise<{ sent: boolean; provider: string | null }> {
  const normalized = normalizeIndianPhone(phone);
  if (!normalized) return { sent: false, provider: null };

  // 1. Twilio SMS API
  const twilioSid = process.env.TWILIO_ACCOUNT_SID;
  const twilioToken = process.env.TWILIO_AUTH_TOKEN;
  const twilioFrom = process.env.TWILIO_FROM_NUMBER;
  if (twilioSid && twilioToken && twilioFrom) {
    try {
      const creds = Buffer.from(`${twilioSid}:${twilioToken}`).toString("base64");
      const form = new URLSearchParams({
        To: normalized.e164,
        From: twilioFrom,
        Body: message,
      });
      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`, {
        method: "POST",
        headers: {
          Authorization: `Basic ${creds}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: form.toString(),
      });
      if (res.ok) {
        return { sent: true, provider: "twilio" };
      }
      console.warn("Twilio SMS error:", await res.text());
    } catch (err) {
      console.warn("Twilio SMS exception:", err);
    }
  }

  // 2. Fast2SMS API
  const fast2SmsKey = process.env.FAST2SMS_API_KEY || process.env.SMS_API_KEY;
  if (fast2SmsKey) {
    try {
      const res = await fetch("https://www.fast2sms.com/dev/bulkV2", {
        method: "POST",
        headers: {
          authorization: fast2SmsKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          route: "q",
          message,
          language: "english",
          flash: 0,
          numbers: normalized.last10,
        }),
      });
      if (res.ok) {
        return { sent: true, provider: "fast2sms" };
      }
      console.warn("Fast2SMS error:", await res.text());
    } catch (err) {
      console.warn("Fast2SMS exception:", err);
    }
  }

  // 3. MSG91 OTP / Flow API
  const msg91Key = process.env.MSG91_AUTH_KEY;
  const msg91TemplateId = process.env.MSG91_TEMPLATE_ID;
  if (msg91Key && msg91TemplateId) {
    try {
      const res = await fetch("https://control.msg91.com/api/v5/otp", {
        method: "POST",
        headers: {
          authkey: msg91Key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          template_id: msg91TemplateId,
          mobile: `91${normalized.last10}`,
          otp: otpCode,
        }),
      });
      if (res.ok) {
        return { sent: true, provider: "msg91" };
      }
      console.warn("MSG91 error:", await res.text());
    } catch (err) {
      console.warn("MSG91 exception:", err);
    }
  }

  // 4. Generic SMS Webhook (optional custom gateway)
  const webhookUrl = process.env.SMS_WEBHOOK_URL;
  if (webhookUrl) {
    try {
      const res = await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(process.env.SMS_WEBHOOK_SECRET ? { Authorization: `Bearer ${process.env.SMS_WEBHOOK_SECRET}` } : {}),
        },
        body: JSON.stringify({ to: normalized.e164, phone: normalized.last10, message, otp: otpCode }),
      });
      if (res.ok) {
        return { sent: true, provider: "webhook" };
      }
    } catch (err) {
      console.warn("SMS Webhook exception:", err);
    }
  }

  return { sent: false, provider: null };
}

/**
 * Sends a WhatsApp OTP message automatically if WhatsApp Business API credentials are set.
 */
async function sendDirectWhatsAppOtp(phone: string, message: string): Promise<boolean> {
  const whatsappApiUrl = process.env.WHATSAPP_API_URL;
  const whatsappToken = process.env.WHATSAPP_API_TOKEN;
  const normalized = normalizeIndianPhone(phone);
  if (!whatsappApiUrl || !whatsappToken || !normalized) return false;

  try {
    const res = await fetch(whatsappApiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${whatsappToken}`,
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: `91${normalized.last10}`,
        type: "text",
        text: { body: message },
      }),
    });
    return res.ok;
  } catch (err) {
    console.warn("WhatsApp OTP delivery error:", err);
    return false;
  }
}

/**
 * Unified OTP Dispatcher:
 * Automatically sends EVERY OTP directly to the user's Gmail/Email AND via SMS to their phone number,
 * so customers never need to open the website to view or retrieve their OTP.
 */
export async function dispatchOtpNotification({
  email,
  phone,
  name,
  otpCode,
  purpose,
  orderId,
}: {
  email?: string | null;
  phone?: string | null;
  name?: string | null;
  otpCode: string;
  purpose: "login" | "delivery";
  orderId?: string;
}): Promise<OtpDeliveryChannels> {
  const cleanName = name || "Customer";
  const safeName = escapeHtml(cleanName);
  const shortOrderId = orderId ? orderId.slice(0, 8).toUpperCase() : "";

  let emailSent = false;
  let emailProvider: string | null = null;

  if (email && email.includes("@")) {
    if (purpose === "login") {
      try {
        await sendLoginOtpEmail({ to: email, name: cleanName, otpCode });
        emailSent = Boolean(process.env.RESEND_API_KEY);
        emailProvider = emailSent ? "resend" : null;
      } catch (err) {
        console.error("Login OTP email error:", err);
      }
    } else {
      const subject = `Your Delivery OTP is ${otpCode} — Bhatia Stores Order #${shortOrderId}`;
      const html = `
        <div style="font-family: Arial, sans-serif; max-width: 580px; margin: 0 auto; padding: 28px; border: 1px solid #e7e2d7; border-radius: 18px; background: #ffffff;">
          <div style="font-family: Georgia, serif; font-size: 18px; font-weight: bold; letter-spacing: 2px; color: #4a3373;">THE BHATIAS</div>
          <p style="font-size: 11px; color: #a08b68; letter-spacing: 1px; margin-top: 2px;">PREMIUM HARDWARE &amp; SANITARYWARE</p>
          <hr style="border: none; border-top: 1px solid #f0ece3; margin: 18px 0;" />
          <h2 style="color: #111827; margin: 0 0 10px;">Delivery Verification OTP</h2>
          <p style="color: #374151; font-size: 14px; line-height: 1.6;">Hello <strong>${safeName}</strong>,</p>
          <p style="color: #374151; font-size: 14px; line-height: 1.6;">
            Your Bhatia Stores order <strong>#${escapeHtml(shortOrderId)}</strong> is ready for delivery.
            Share this 4-digit OTP directly with the delivery executive when your package arrives (no need to open the website):
          </p>
          <div style="background-color: #f7f5f0; border: 1px solid #e2d5c3; padding: 22px; text-align: center; border-radius: 14px; margin: 22px 0;">
            <span style="font-size: 34px; font-weight: 800; letter-spacing: 10px; color: #111827;">${escapeHtml(otpCode)}</span>
          </div>
          <p style="color: #6b7280; font-size: 12px;">Do not share this OTP until you have received and inspected your parcel.</p>
        </div>
      `;
      const text = `Hello ${cleanName},\n\nYour Bhatia Stores Delivery Verification OTP for Order #${shortOrderId} is: ${otpCode}\n\nShare this OTP directly with your delivery partner on arrival. You do not need to open the website.`;
      emailSent = await sendDirectResendEmail(email, subject, html, text);
      emailProvider = emailSent ? "resend" : null;
    }
  }

  let smsSent = false;
  let smsProvider: string | null = null;
  let whatsappSent = false;

  if (phone) {
    const smsText =
      purpose === "login"
        ? `The Bhatias: Your 6-digit login OTP is ${otpCode}. Valid for 10 minutes. Do not share this code with anyone.`
        : `The Bhatias: Your Delivery OTP for Order #${shortOrderId} is ${otpCode}. Share this code with the delivery partner on arrival.`;

    const [smsRes, waRes] = await Promise.all([
      sendDirectSmsOtp({ phone, message: smsText, otpCode }),
      sendDirectWhatsAppOtp(phone, smsText),
    ]);
    smsSent = smsRes.sent;
    smsProvider = smsRes.provider;
    whatsappSent = waRes;
  }

  return {
    emailSent,
    smsSent,
    whatsappSent,
    emailProvider,
    smsProvider,
  };
}
