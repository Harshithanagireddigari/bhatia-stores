import { NextResponse } from "next/server";
import { getUserByEmail, getUserByPhone } from "@/lib/auth";
import { createOtpChallenge } from "@/lib/otp";
import { dispatchOtpNotification, normalizeIndianPhone } from "@/lib/otp-delivery";
import { isRateLimited } from "@/lib/rate-limit";
import { detectInjectionPatterns, sanitizeEmail } from "@/lib/security";

export async function POST(req: Request) {
  try {
    if (await isRateLimited(req, "forgot-password", 5, 15 * 60_000)) {
      return NextResponse.json({ error: "Please wait before requesting another OTP." }, { status: 429 });
    }
    const body = await req.json().catch(() => ({}));
    const rawIdentifier =
      (typeof body.identifier === "string" && body.identifier.trim()) ||
      (typeof body.email === "string" && body.email.trim()) ||
      (typeof body.phone === "string" && body.phone.trim()) ||
      "";

    if (!rawIdentifier || detectInjectionPatterns(rawIdentifier)) {
      return NextResponse.json(
        { error: "Enter a valid Gmail/email address or 10-digit mobile number." },
        { status: 400 }
      );
    }

    const isEmailInput = rawIdentifier.includes("@");
    const cleanEmailInput = isEmailInput ? sanitizeEmail(rawIdentifier) : "";
    const phoneNormalized = !isEmailInput ? normalizeIndianPhone(rawIdentifier) : null;

    if (isEmailInput && !cleanEmailInput) {
      return NextResponse.json({ error: "Enter a valid Gmail/email address." }, { status: 400 });
    }
    if (!isEmailInput && !phoneNormalized) {
      return NextResponse.json({ error: "Enter a valid Gmail/email address or 10-digit phone number." }, { status: 400 });
    }

    const user = cleanEmailInput
      ? await getUserByEmail(cleanEmailInput)
      : phoneNormalized
        ? await getUserByPhone(phoneNormalized.last10)
        : null;

    const targetEmail = cleanEmailInput || user?.email || null;
    const targetPhone = phoneNormalized?.e164 || user?.phone || (typeof body.phone === "string" ? body.phone.trim() : null);
    const challengeKey = (cleanEmailInput || phoneNormalized?.last10 || targetEmail || "").toLowerCase();

    const challenge = await createOtpChallenge(challengeKey);
    const delivery = await dispatchOtpNotification({
      email: targetEmail,
      phone: targetPhone,
      name: user?.name,
      otpCode: challenge.code,
      purpose: "login",
    });

    const deliveredTargets: string[] = [];
    if (targetEmail && delivery.emailSent) deliveredTargets.push(`Gmail/Email (${targetEmail})`);
    if (targetPhone && (delivery.smsSent || delivery.whatsappSent)) deliveredTargets.push(`SMS (${targetPhone})`);

    return NextResponse.json({
      success: true,
      email: targetEmail,
      phone: targetPhone,
      identifier: challengeKey,
      channels: {
        emailSent: delivery.emailSent,
        smsSent: delivery.smsSent,
        whatsappSent: delivery.whatsappSent,
      },
      message:
        deliveredTargets.length > 0
          ? `6-digit OTP sent directly to ${deliveredTargets.join(" and ")}. Check your inbox or SMS.`
          : `6-digit OTP generated for ${targetEmail || targetPhone}. Configure SMS/Email gateway keys to deliver externally.`,
    });
  } catch (error) {
    console.error("Forgot password OTP error:", error);
    return NextResponse.json({ error: "Unable to send login OTP. Please try again." }, { status: 500 });
  }
}
