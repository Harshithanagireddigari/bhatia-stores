import { NextResponse } from "next/server";
import { getUserByEmail, verifyPassword, setSessionCookie, isUserRestricted } from "@/lib/auth";
import { verifyCaptchaAnswer } from "@/lib/captcha";
import { isRateLimited } from "@/lib/rate-limit";
import { sanitizeEmail, detectInjectionPatterns } from "@/lib/security";
import { 
  checkPasswordLockout, 
  recordFailedPasswordAttempt, 
  resetPasswordAttempts,
  EXACT_LOCKOUT_MESSAGE,
  getBlockedMessage 
} from "@/lib/password-lockout";

// Dummy bcrypt hash to ensure constant-time comparison against timing attacks
const DUMMY_HASH = "$2a$12$K9bQY3k0q7Xy3Q8w4E1zAu7Z6V5Y4X3W2V1U0T9S8R7Q6P5O4N3M2";

export async function POST(req: Request) {
  try {
    // 1. Attack Defense: Payload Size Guard (Prevent memory exhaustion / payload bombing)
    const contentLength = req.headers.get("content-length");
    if (contentLength && parseInt(contentLength, 10) > 32 * 1024) {
      return NextResponse.json(
        { error: "Payload too large. Request blocked for server safety." },
        { status: 413 }
      );
    }

    const forwarded = req.headers.get("x-forwarded-for");
    const clientIp = forwarded ? forwarded.split(",")[0].trim() : req.headers.get("x-real-ip") || "127.0.0.1";

    // 2. Attack Defense: IP Flood / Brute-force rate limiting
    if (await isRateLimited(req, "login", 30, 15 * 60_000)) {
      return NextResponse.json(
        { error: "Too many login attempts from this network. Server rate limit protection active." },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Malformed request payload" }, { status: 400 });
    }

    const { email, password, captchaAnswer } = body;
    
    // 3. Attack Defense: SQL / NoSQL / Script Injection Pattern Detection
    if (typeof email === "string" && detectInjectionPatterns(email)) {
      return NextResponse.json({ error: "Invalid input detected. Request flagged by security WAF." }, { status: 400 });
    }
    if (typeof password === "string" && detectInjectionPatterns(password)) {
      return NextResponse.json({ error: "Invalid input detected. Request flagged by security WAF." }, { status: 400 });
    }
    
    const sanitizedEmail = sanitizeEmail(email);
    if (!sanitizedEmail || !password || typeof password !== "string") {
      return NextResponse.json({ error: "Valid email and password are required" }, { status: 400 });
    }

    // 4. Strict Lockout Verification: Check if account or IP is already blocked for 1 hour
    const lockout = await checkPasswordLockout(sanitizedEmail, clientIp);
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

    // 5. Bot / Automation Defense: Human verification check
    if (!(await verifyCaptchaAnswer(captchaAnswer))) {
      return NextResponse.json(
        { error: "Human verification failed or expired. Please solve the security challenge." },
        { status: 400 }
      );
    }

    const user = await getUserByEmail(sanitizedEmail);

    // 6. Timing Attack Neutralization:
    // When user is not found, we still compare password against DUMMY_HASH so the server response
    // duration is identical, preventing attackers from enumerating valid account emails.
    if (!user) {
      await verifyPassword(password, DUMMY_HASH).catch(() => false);
      const fail = await recordFailedPasswordAttempt(sanitizedEmail, clientIp);
      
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

    // 7. Constant-Time Password Verification
    const valid = await verifyPassword(password, user.password);
    if (!valid) {
      const fail = await recordFailedPasswordAttempt(sanitizedEmail, clientIp);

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

    // 8. Successful Login: Clear password attempts counter
    await resetPasswordAttempts(sanitizedEmail, clientIp);

    // 9. Store Administrator Restriction Guard
    if (user.role !== "admin") {
      const restricted = (await isUserRestricted(user.email)) || (await isUserRestricted(user.id));
      if (restricted) {
        return NextResponse.json(
          { error: "Your access has been restricted by the store administrator. Please contact support." },
          { status: 403 }
        );
      }
    }

    await setSessionCookie(user.id);

    return NextResponse.json({
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  } catch (error) {
    console.error("Login security error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal server security error" },
      { status: 500 }
    );
  }
}
