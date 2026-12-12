import { NextResponse } from "next/server";
import { createUser, getUserByEmail, getUserByPhone, setSessionCookie, isUserRestricted } from "@/lib/auth";
import { verifyOtpAnswer } from "@/lib/otp";
import { normalizeIndianPhone } from "@/lib/otp-delivery";
import { isRateLimited, getClientIp } from "@/lib/rate-limit";
import { sanitizeEmail, detectInjectionPatterns } from "@/lib/security";
import {
  checkPasswordLockout,
  recordFailedPasswordAttempt,
  resetPasswordAttempts,
  getBlockedMessage,
} from "@/lib/password-lockout";

export async function POST(req: Request) {
  try {
    if (await isRateLimited(req, "verify-otp", 10, 15 * 60_000)) {
      return NextResponse.json(
        { error: "Too many OTP verification attempts. Please try again later." },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
    }

    const rawIdentifier =
      (typeof body.identifier === "string" && body.identifier.trim()) ||
      (typeof body.email === "string" && body.email.trim()) ||
      (typeof body.phone === "string" && body.phone.trim()) ||
      "";
    const { otp } = body;

    if (!rawIdentifier || !otp || typeof otp !== "string") {
      return NextResponse.json({ error: "Email/phone and 6-digit OTP code are required." }, { status: 400 });
    }

    if (detectInjectionPatterns(rawIdentifier) || detectInjectionPatterns(otp)) {
      return NextResponse.json({ error: "Invalid input detected." }, { status: 400 });
    }

    const isEmailInput = rawIdentifier.includes("@");
    const cleanEmail = isEmailInput ? sanitizeEmail(rawIdentifier) : "";
    const phoneNorm = !isEmailInput ? normalizeIndianPhone(rawIdentifier) : null;
    const challengeKey = (cleanEmail || phoneNorm?.last10 || "").toLowerCase();
    const cleanOtp = otp.trim();

    if (!challengeKey || !/^\d{6}$/.test(cleanOtp)) {
      return NextResponse.json({ error: "Valid email/phone and 6-digit OTP code are required." }, { status: 400 });
    }

    const clientIp = getClientIp(req);
    const lockout = await checkPasswordLockout(`otp:${challengeKey}`, clientIp);
    if (lockout.isLocked) {
      return NextResponse.json(
        {
          error: lockout.errorMessage || getBlockedMessage(lockout.remainingMinutes),
          locked: true,
          attemptsLeft: 0,
          remainingMinutes: lockout.remainingMinutes,
        },
        { status: 423 }
      );
    }

    if (await isUserRestricted(challengeKey)) {
      return NextResponse.json(
        { error: "Your access has been restricted by the store administrator. Please contact support." },
        { status: 403 }
      );
    }

    const valid = await verifyOtpAnswer(challengeKey, cleanOtp);
    if (!valid) {
      const fail = await recordFailedPasswordAttempt(`otp:${challengeKey}`, clientIp);
      return NextResponse.json(
        {
          error: fail.isLocked
            ? fail.errorMessage
            : `Invalid or expired OTP code. ${fail.attemptsLeft} attempt${fail.attemptsLeft === 1 ? "" : "s"} remaining before 1-hour lockout.`,
          locked: fail.isLocked,
          attemptsLeft: fail.attemptsLeft,
        },
        { status: fail.isLocked ? 423 : 400 }
      );
    }

    await resetPasswordAttempts(`otp:${challengeKey}`, clientIp);

    let user = cleanEmail
      ? await getUserByEmail(cleanEmail)
      : phoneNorm
        ? await getUserByPhone(phoneNorm.last10)
        : null;

    if (user && user.role !== "admin" && ((await isUserRestricted(user.id)) || (await isUserRestricted(user.email)))) {
      return NextResponse.json(
        { error: "Your access has been restricted by the store administrator. Please contact support." },
        { status: 403 }
      );
    }

    if (!user && cleanEmail) {
      const nameParts = cleanEmail.split("@")[0].split(/[^a-zA-Z0-9]/).filter(Boolean);
      const formattedName = nameParts.map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(" ") || "Customer";
      const randomPassword = `OtpPass#${Math.floor(100000 + Math.random() * 900000)}`;
      await createUser(formattedName, cleanEmail, randomPassword);
      user = await getUserByEmail(cleanEmail);
    }

    if (!user) {
      return NextResponse.json(
        { error: "No registered account found for this phone number. Please sign in with your Gmail/email first." },
        { status: 404 }
      );
    }

    await setSessionCookie(user.id);
    return NextResponse.json({
      success: true,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  } catch (error) {
    console.error("Verify OTP error:", error);
    return NextResponse.json({ error: "Server error during OTP verification" }, { status: 500 });
  }
}
