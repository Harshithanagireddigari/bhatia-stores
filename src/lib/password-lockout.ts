import { redis } from "@/lib/redis";
import { db } from "@/db";
import { rateLimits } from "@/db/schema";
import { eq, lt } from "drizzle-orm";

export const MAX_PASSWORD_ATTEMPTS = 3;
export const LOCKOUT_DURATION_SECONDS = 3600; // Exactly 1 hour
export const LOCKOUT_DURATION_MS = LOCKOUT_DURATION_SECONDS * 1000;

export const EXACT_LOCKOUT_MESSAGE = 
  "Attempts reached its limit after three attempts and the account is blocked for one hour.";

export function getBlockedMessage(remainingMinutes: number): string {
  if (remainingMinutes <= 0) return EXACT_LOCKOUT_MESSAGE;
  return `Attempts reached its limit after three attempts and the account is blocked for one hour. Please try again in ${remainingMinutes} minute${remainingMinutes === 1 ? "" : "s"}.`;
}

// Thread-safe in-memory store with atomic operations to prevent race conditions during concurrent flood attacks
interface MemoryRecord {
  attempts: number;
  lockedUntil: number | null;
  lastAttemptAt: number;
}

const memoryStore = new Map<string, MemoryRecord>();

function getMemoryKey(identifier: string): string {
  return `pwd-lock:${identifier.toLowerCase().trim()}`;
}

/**
 * Checks whether an account or IP is currently locked out due to exceeding 3 password attempts.
 */
export async function checkPasswordLockout(
  email: string,
  ip: string
): Promise<{ isLocked: boolean; remainingMinutes: number; attemptsCount: number; attemptsLeft: number; errorMessage?: string }> {
  const now = Date.now();
  const emailKey = getMemoryKey(`email:${email}`);
  const ipKey = getMemoryKey(`ip:${ip}`);

  // 1. Fast path: in-memory atomic record
  for (const key of [emailKey, ipKey]) {
    const record = memoryStore.get(key);
    if (record) {
      if (record.lockedUntil && record.lockedUntil > now) {
        const remainingMinutes = Math.max(1, Math.ceil((record.lockedUntil - now) / 60000));
        return {
          isLocked: true,
          remainingMinutes,
          attemptsCount: record.attempts,
          attemptsLeft: 0,
          errorMessage: getBlockedMessage(remainingMinutes),
        };
      }
      // Clear expired lock
      if (record.lockedUntil && record.lockedUntil <= now) {
        memoryStore.delete(key);
      }
    }
  }

  // 2. Redis Persistent Check
  const redisLockKey = `lockout:${email.toLowerCase().trim()}`;
  try {
    const redisVal = await redis.get(redisLockKey);
    if (redisVal) {
      const lockData = JSON.parse(redisVal);
      if (lockData.lockedUntil && lockData.lockedUntil > now) {
        const remainingMinutes = Math.max(1, Math.ceil((lockData.lockedUntil - now) / 60000));
        // Cache in memory for instant subsequent blocks
        memoryStore.set(emailKey, {
          attempts: MAX_PASSWORD_ATTEMPTS,
          lockedUntil: lockData.lockedUntil,
          lastAttemptAt: now,
        });
        return {
          isLocked: true,
          remainingMinutes,
          attemptsCount: MAX_PASSWORD_ATTEMPTS,
          attemptsLeft: 0,
          errorMessage: getBlockedMessage(remainingMinutes),
        };
      }
    }
  } catch (err) {
    // Redis offline fallback
  }

  // 3. PostgreSQL Database Fallback
  try {
    const dbKey = `pwd_lock:${email.toLowerCase().trim()}`;
    const rows = await db.select().from(rateLimits).where(eq(rateLimits.key, dbKey)).limit(1);
    if (rows[0]) {
      const resetTime = new Date(rows[0].resetAt).getTime();
      if (resetTime > now && rows[0].count >= MAX_PASSWORD_ATTEMPTS) {
        const remainingMinutes = Math.max(1, Math.ceil((resetTime - now) / 60000));
        memoryStore.set(emailKey, {
          attempts: rows[0].count,
          lockedUntil: resetTime,
          lastAttemptAt: now,
        });
        return {
          isLocked: true,
          remainingMinutes,
          attemptsCount: rows[0].count,
          attemptsLeft: 0,
          errorMessage: getBlockedMessage(remainingMinutes),
        };
      }
    }
  } catch (err) {
    // Database offline fallback
  }

  const currentAttempts = memoryStore.get(emailKey)?.attempts || 0;
  return {
    isLocked: false,
    remainingMinutes: 0,
    attemptsCount: currentAttempts,
    attemptsLeft: Math.max(0, MAX_PASSWORD_ATTEMPTS - currentAttempts),
  };
}

/**
 * Atomically increments failed password attempts.
 * If 3 attempts are reached, locks the account for exactly 1 hour.
 */
export async function recordFailedPasswordAttempt(
  email: string,
  ip: string
): Promise<{ isLocked: boolean; attemptsCount: number; attemptsLeft: number; remainingMinutes: number; errorMessage: string }> {
  const now = Date.now();
  const lockedUntil = now + LOCKOUT_DURATION_MS;
  const emailKey = getMemoryKey(`email:${email}`);
  const ipKey = getMemoryKey(`ip:${ip}`);

  let record = memoryStore.get(emailKey) || {
    attempts: 0,
    lockedUntil: null,
    lastAttemptAt: now,
  };

  record.attempts += 1;
  record.lastAttemptAt = now;

  let isLocked = false;
  if (record.attempts >= MAX_PASSWORD_ATTEMPTS) {
    record.lockedUntil = lockedUntil;
    isLocked = true;
  }
  memoryStore.set(emailKey, record);

  // Sync to IP record as well
  let ipRecord = memoryStore.get(ipKey) || { attempts: 0, lockedUntil: null, lastAttemptAt: now };
  ipRecord.attempts += 1;
  if (ipRecord.attempts >= MAX_PASSWORD_ATTEMPTS) {
    ipRecord.lockedUntil = lockedUntil;
  }
  memoryStore.set(ipKey, ipRecord);

  // Sync with Redis
  const redisLockKey = `lockout:${email.toLowerCase().trim()}`;
  try {
    await redis.set(
      redisLockKey,
      JSON.stringify({
        attempts: record.attempts,
        lockedUntil: isLocked ? lockedUntil : null,
      }),
      LOCKOUT_DURATION_SECONDS
    );
  } catch {
    // Redis optional
  }

  // Sync with PostgreSQL
  try {
    const dbKey = `pwd_lock:${email.toLowerCase().trim()}`;
    await db.delete(rateLimits).where(lt(rateLimits.resetAt, new Date()));
    const existing = await db.select().from(rateLimits).where(eq(rateLimits.key, dbKey)).limit(1);

    if (!existing[0]) {
      await db.insert(rateLimits).values({
        key: dbKey,
        count: record.attempts,
        resetAt: new Date(lockedUntil),
      });
    } else {
      await db
        .update(rateLimits)
        .set({
          count: record.attempts,
          resetAt: new Date(lockedUntil),
        })
        .where(eq(rateLimits.key, dbKey));
    }
  } catch {
    // Database optional
  }

  const attemptsLeft = Math.max(0, MAX_PASSWORD_ATTEMPTS - record.attempts);
  const remainingMinutes = isLocked ? 60 : 0;

  // Use the exact user requested sentence when locked
  const errorMessage = isLocked
    ? EXACT_LOCKOUT_MESSAGE
    : `Invalid email or password. You have ${attemptsLeft} attempt${attemptsLeft === 1 ? "" : "s"} remaining before 1-hour account lockout.`;

  return {
    isLocked,
    attemptsCount: record.attempts,
    attemptsLeft,
    remainingMinutes,
    errorMessage,
  };
}

/**
 * Resets failed password attempts upon a successful login.
 */
export async function resetPasswordAttempts(email: string, ip: string): Promise<void> {
  const emailKey = getMemoryKey(`email:${email}`);
  const ipKey = getMemoryKey(`ip:${ip}`);
  memoryStore.delete(emailKey);
  memoryStore.delete(ipKey);

  try {
    const redisLockKey = `lockout:${email.toLowerCase().trim()}`;
    await redis.del(redisLockKey);
  } catch {
    // Redis optional
  }

  try {
    const dbKey = `pwd_lock:${email.toLowerCase().trim()}`;
    await db.delete(rateLimits).where(eq(rateLimits.key, dbKey));
  } catch {
    // Database optional
  }
}
