import { NextResponse } from "next/server";
import { createUser, getUserByEmail, setSessionCookie, verifyPassword, isUserRestricted } from "@/lib/auth";
import { isRateLimited, getClientIp } from "@/lib/rate-limit";
import { sanitizeEmail, sanitizeString, detectInjectionPatterns } from "@/lib/security";
import {
  checkPasswordLockout,
  recordFailedPasswordAttempt,
  resetPasswordAttempts,
  getBlockedMessage,
} from "@/lib/password-lockout";

export async function POST(req: Request) {
  try {
    if (await isRateLimited(req, "google-auth", 15, 15 * 60_000)) {
      return NextResponse.json(
        { error: "Too many authentication attempts. Please try again later." },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Malformed request payload." }, { status: 400 });
    }

    const { email, password, name } = body;
    if (!email || !password || typeof email !== "string" || typeof password !== "string") {
      return NextResponse.json({ error: "Google account email and password are required." }, { status: 400 });
    }

    if (detectInjectionPatterns(email) || detectInjectionPatterns(password)) {
      return NextResponse.json({ error: "Invalid input detected." }, { status: 400 });
    }

    const cleanEmail = sanitizeEmail(email);
    const cleanPassword = password.trim();
    if (!cleanEmail || cleanPassword.length < 6) {
      return NextResponse.json({ error: "Valid email and password (min 6 characters) are required." }, { status: 400 });
    }
    const cleanName = sanitizeString(name || cleanEmail.split("@")[0], 100) || "Customer";

    const clientIp = getClientIp(req);
    const lockout = await checkPasswordLockout(cleanEmail, clientIp);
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

    if (await isUserRestricted(cleanEmail)) {
      return NextResponse.json(
        { error: "Your access has been restricted by the store administrator. Please contact support." },
        { status: 403 }
      );
    }

    let user = await getUserByEmail(cleanEmail);
    if (user && user.role !== "admin" && (await isUserRestricted(user.id))) {
      return NextResponse.json(
        { error: "Your access has been restricted by the store administrator. Please contact support." },
        { status: 403 }
      );
    }

    if (user) {
      const isValid = await verifyPassword(cleanPassword, user.password);
      if (!isValid) {
        const fail = await recordFailedPasswordAttempt(cleanEmail, clientIp);
        return NextResponse.json(
          {
            error: fail.errorMessage,
            locked: fail.isLocked,
            attemptsLeft: fail.attemptsLeft,
            remainingMinutes: fail.remainingMinutes,
          },
          { status: fail.isLocked ? 423 : 401 }
        );
      }
      await resetPasswordAttempts(cleanEmail, clientIp);
    } else {
      await createUser(cleanName, cleanEmail, cleanPassword);
      user = await getUserByEmail(cleanEmail);
    }

    if (!user) {
      return NextResponse.json({ error: "Failed to create user account." }, { status: 500 });
    }

    await setSessionCookie(user.id);
    return NextResponse.json({
      success: true,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  } catch (error) {
    console.error("Google Auth Error:", error);
    return NextResponse.json({ error: "Could not log in with Google" }, { status: 500 });
  }
}
