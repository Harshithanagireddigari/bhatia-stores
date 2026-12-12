import { NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/redis";

interface WindowEntry {
  count: number;
  resetAt: number;
}

const memoryBuckets = new Map<string, WindowEntry>();
const MAX_BUCKETS = 60_000;

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const cfIp = req.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;
  return "127.0.0.1";
}

function checkMemoryBucket(
  key: string,
  limit: number,
  windowMs: number
): { success: boolean; limit: number; remaining: number; reset: number } {
  const now = Date.now();
  const existing = memoryBuckets.get(key);

  if (!existing || existing.resetAt <= now) {
    if (memoryBuckets.size >= MAX_BUCKETS) {
      let scanned = 0;
      for (const [k, v] of memoryBuckets) {
        if (v.resetAt <= now) memoryBuckets.delete(k);
        if (++scanned >= 200 || memoryBuckets.size < MAX_BUCKETS * 0.85) break;
      }
      // If active burst keeps bucket count full, evict oldest insertion-ordered entries in O(1)
      while (memoryBuckets.size >= MAX_BUCKETS) {
        const oldestKey = memoryBuckets.keys().next().value;
        if (oldestKey === undefined) break;
        memoryBuckets.delete(oldestKey);
      }
    }
    const resetAt = now + windowMs;
    memoryBuckets.set(key, { count: 1, resetAt });
    return {
      success: true,
      limit,
      remaining: Math.max(0, limit - 1),
      reset: Math.ceil(windowMs / 1000),
    };
  }

  existing.count += 1;
  const remaining = Math.max(0, limit - existing.count);
  const reset = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));

  return {
    success: existing.count <= limit,
    limit,
    remaining,
    reset,
  };
}

export async function isRateLimited(
  req: Request,
  actionKey: string,
  maxAttempts: number = 30,
  windowMs: number = 60 * 1000
): Promise<boolean> {
  const ip = getClientIp(req);
  const identifier = `${ip}:${actionKey}`;

  // Always enforce atomic in-memory limit first (fast & fail-closed)
  const mem = checkMemoryBucket(identifier, maxAttempts, windowMs);
  if (!mem.success) {
    return true;
  }

  // Also synchronize with Redis/DB rate limiter when configured
  const hasRedis = Boolean(process.env.REDIS_URL || process.env.UPSTASH_REDIS_REST_URL);
  if (hasRedis) {
    try {
      const res = await checkRateLimit(identifier, maxAttempts, windowMs);
      return !res.success;
    } catch {
      return false;
    }
  }

  return false;
}

export function rateLimit(
  req: Request,
  limit: number = 60,
  windowMs: number = 60 * 1000,
  bucketPrefix?: string
): { success: boolean; limit: number; remaining: number; reset: number } {
  const ip = getClientIp(req);
  let pathname = "/";
  try {
    pathname = new URL(req.url).pathname;
  } catch {
    pathname = "/";
  }
  const key = `${ip}:${bucketPrefix || pathname}`;
  return checkMemoryBucket(key, limit, windowMs);
}

export function enforceRateLimit(
  req: Request,
  limit: number = 30,
  windowMs: number = 60 * 1000,
  bucketPrefix?: string
) {
  const result = rateLimit(req, limit, windowMs, bucketPrefix);
  if (!result.success) {
    return NextResponse.json(
      {
        error: "Too many requests. Rate limit protection active. Please try again shortly.",
        retryAfterSeconds: result.reset,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(result.reset),
          "X-RateLimit-Limit": String(result.limit),
          "X-RateLimit-Remaining": "0",
          "X-RateLimit-Reset": String(result.reset),
        },
      }
    );
  }
  return null;
}
