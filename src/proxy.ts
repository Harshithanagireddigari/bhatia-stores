import { NextResponse, type NextRequest } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import {
  detectPathTraversal,
  detectSqlInjection,
  detectXssInjection,
  isSafeRedirectTarget,
} from "@/lib/security";

// Known malicious user agent signatures used by automated vulnerability scanners and attack scripts
const MALICIOUS_USER_AGENTS = [
  "sqlmap",
  "nikto",
  "wpscan",
  "dirbuster",
  "gobuster",
  "acunetix",
  "nessus",
  "masscan",
  "zgrab",
  "havij",
  "webshag",
  "nmap",
];

// Dangerous path traversal, XSS, and sensitive server file access patterns
const SUSPICIOUS_PATH_PATTERNS = [
  /\.\./,                  // Path traversal: ../
  /\.env/i,                // Probing environment variables
  /\.git/i,                // Probing git repository
  /\.aws/i,                // Probing cloud credentials
  /\.ssh/i,                // Probing SSH keys
  /\/etc\/passwd/i,        // Unix system files
  /\/proc\/self/i,         // Linux proc probing
  /\/win\.ini/i,           // Windows system files
  /wp-config\.php/i,       // PHP/WordPress probing
  /phpmyadmin/i,           // Database console probing
  /\/\.well-known\/.*eval/i,
  /base64_decode/i,        // Code injection
];

const REDIRECT_PARAM_KEYS = new Set([
  "redirect",
  "redirecturl",
  "next",
  "returnto",
  "callbackurl",
  "goto",
  "dest",
]);

function getRatePolicy(pathname: string, method: string): { limit: number; windowMs: number; bucket: string } {
  if (!pathname.startsWith("/api/")) {
    return { limit: 600, windowMs: 60_000, bucket: "page:general" };
  }
  if (pathname === "/api/health") {
    return { limit: 600, windowMs: 60_000, bucket: "api:health" };
  }

  // Strict auth endpoints
  if (pathname.startsWith("/api/auth/")) {
    if (pathname === "/api/auth/me" || pathname === "/api/auth/captcha") {
      return { limit: 120, windowMs: 60_000, bucket: `api:auth:${pathname}` };
    }
    return { limit: 20, windowMs: 60_000, bucket: `api:auth:strict:${pathname}` };
  }

  // Write / sensitive endpoints
  if (
    pathname.startsWith("/api/upload") ||
    pathname.startsWith("/api/boq") ||
    pathname.startsWith("/api/coupons/validate") ||
    pathname.startsWith("/api/razorpay") ||
    pathname.startsWith("/api/delivery-agents")
  ) {
    return { limit: 20, windowMs: 60_000, bucket: `api:sensitive:${pathname}` };
  }

  if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
    return { limit: 45, windowMs: 60_000, bucket: `api:write:${pathname}` };
  }

  return { limit: 300, windowMs: 60_000, bucket: "api:general" };
}

function safeDecodeUri(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function forbiddenJson(message: string, status = 403) {
  return new NextResponse(JSON.stringify({ error: message }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export async function proxy(req: NextRequest) {
  const url = req.nextUrl;
  const pathname = url.pathname;
  const userAgent = req.headers.get("user-agent")?.toLowerCase() || "";
  const searchParams = url.search;

  // 1. MITM & DNS Spoofing Defense: Enforce Host Integrity and HTTPS in production
  const hostHeader = (req.headers.get("host") || "").toLowerCase().trim();
  const forwardedHost = (req.headers.get("x-forwarded-host") || "").split(",")[0].toLowerCase().trim();
  if (forwardedHost && hostHeader && forwardedHost !== hostHeader) {
    return forbiddenJson("Host header mismatch prohibited. Potential DNS spoofing or host poisoning blocked.");
  }

  if (
    process.env.NODE_ENV === "production" &&
    req.headers.get("x-forwarded-proto") === "http" &&
    !hostHeader.startsWith("localhost") &&
    !hostHeader.startsWith("127.0.0.1")
  ) {
    const httpsUrl = new URL(req.url);
    httpsUrl.protocol = "https:";
    return NextResponse.redirect(httpsUrl, 301);
  }

  // 2. DDoS & URI Bombing Defense: Block oversized URLs & excessive non-upload payloads
  const fullTarget = `${pathname}${searchParams}`;
  if (fullTarget.length > 2048) {
    return forbiddenJson("Request URI exceeds maximum safe length.", 414);
  }

  const contentLengthHeader = req.headers.get("content-length");
  if (contentLengthHeader) {
    const contentLength = Number(contentLengthHeader);
    const maxAllowedBytes = pathname.startsWith("/api/upload") ? 55 * 1024 * 1024 : 256 * 1024;
    if (Number.isFinite(contentLength) && contentLength > maxAllowedBytes) {
      return forbiddenJson("Payload too large. Blocked by DDoS protection.", 413);
    }
  }

  // 3. Block Automated Vulnerability Scanners & Attack Tools
  if (MALICIOUS_USER_AGENTS.some((bot) => userAgent.includes(bot))) {
    return forbiddenJson("Access denied. Automated scanner blocked by security firewall.");
  }

  // 4. CSRF Defense: Verify Sec-Fetch-Site and Origin on state-changing API calls
  if (
    pathname.startsWith("/api/") &&
    req.method !== "GET" &&
    req.method !== "HEAD" &&
    req.method !== "OPTIONS"
  ) {
    const secFetchSite = (req.headers.get("sec-fetch-site") || "").toLowerCase().trim();
    if (secFetchSite === "cross-site") {
      return forbiddenJson("CSRF attack prohibited: cross-site state-changing request blocked.");
    }

    const originHeader = req.headers.get("origin");
    if (originHeader) {
      try {
        const originHost = new URL(originHeader).host.toLowerCase();
        if (hostHeader && originHost !== hostHeader) {
          return forbiddenJson("CSRF attack prohibited: origin mismatch blocked.");
        }
      } catch {
        return forbiddenJson("CSRF attack prohibited: invalid origin header.");
      }
    }
  }

  // 5. Directory Traversal, Phishing Open Redirect, XSS, & SQL Injection in URL / Query
  const decodedTarget = safeDecodeUri(fullTarget);
  const doubleDecodedTarget = safeDecodeUri(decodedTarget);
  const plusDecodedTarget = doubleDecodedTarget.replace(/\+/g, " ");
  const candidates = [fullTarget, decodedTarget, doubleDecodedTarget, plusDecodedTarget];

  if (
    candidates.some((c) => detectPathTraversal(c)) ||
    SUSPICIOUS_PATH_PATTERNS.some((pattern) => candidates.some((c) => pattern.test(c)))
  ) {
    return forbiddenJson("Directory traversal or restricted file probing is strictly prohibited.");
  }

  if (candidates.some((c) => detectXssInjection(c))) {
    return forbiddenJson("Cross-Site Scripting (XSS) is strictly prohibited. Request blocked.");
  }

  for (const [paramKey, paramValue] of url.searchParams.entries()) {
    if (REDIRECT_PARAM_KEYS.has(paramKey.toLowerCase()) && paramValue.trim()) {
      if (!isSafeRedirectTarget(paramValue)) {
        return forbiddenJson("Open redirect / phishing target is strictly prohibited.");
      }
    }
    if (detectSqlInjection(paramKey) || detectSqlInjection(paramValue)) {
      return forbiddenJson("SQL injection is strictly prohibited. Request blocked.");
    }
    if (detectXssInjection(paramKey) || detectXssInjection(paramValue)) {
      return forbiddenJson("Cross-Site Scripting (XSS) is strictly prohibited. Request blocked.");
    }
    if (detectPathTraversal(paramValue)) {
      return forbiddenJson("Directory traversal is strictly prohibited. Request blocked.");
    }
  }

  if (candidates.some((c) => detectSqlInjection(c))) {
    return forbiddenJson("SQL injection is strictly prohibited. Request blocked.");
  }

  // 6. Strictly Prohibit SQLi, XSS, & Traversal inside JSON / Form Request Bodies
  if (req.method !== "GET" && req.method !== "HEAD" && req.method !== "OPTIONS") {
    const contentType = req.headers.get("content-type")?.toLowerCase() || "";
    const isInspectableBody =
      contentType.includes("application/json") ||
      contentType.includes("application/x-www-form-urlencoded") ||
      contentType.includes("text/plain");

    if (isInspectableBody) {
      try {
        const rawBody = await req.clone().text();
        if (rawBody && rawBody.length <= 128 * 1024) {
          const decodedBody = contentType.includes("x-www-form-urlencoded")
            ? safeDecodeUri(rawBody.replace(/\+/g, " "))
            : rawBody;
          if (detectSqlInjection(rawBody) || detectSqlInjection(decodedBody)) {
            return forbiddenJson("SQL injection is strictly prohibited. Request blocked.");
          }
          if (detectXssInjection(rawBody) || detectXssInjection(decodedBody)) {
            return forbiddenJson("Cross-Site Scripting (XSS) is strictly prohibited. Request blocked.");
          }
          if (detectPathTraversal(rawBody) || detectPathTraversal(decodedBody)) {
            return forbiddenJson("Directory traversal is strictly prohibited. Request blocked.");
          }
        }
      } catch {
        // Ignore unreadable streams
      }
    }
  }

  // 7. Global DDoS & Rate Limiting Protection (Pages + APIs)
  const policy = getRatePolicy(pathname, req.method);
  const rate = rateLimit(req, policy.limit, policy.windowMs, policy.bucket);
  const rateHeaders: Record<string, string> = {
    "X-RateLimit-Limit": String(rate.limit),
    "X-RateLimit-Remaining": String(rate.remaining),
    "X-RateLimit-Reset": String(rate.reset),
  };

  if (!rate.success) {
    return NextResponse.json(
      {
        error: "Too many requests. DDoS / rate limit protection active.",
        retryAfterSeconds: rate.reset,
      },
      {
        status: 429,
        headers: {
          ...rateHeaders,
          "Retry-After": String(rate.reset),
        },
      }
    );
  }

  // 8. Hardened Security Headers (Clickjacking, MITM, DNS Spoofing, MIME Sniffing, XSS)
  const response = NextResponse.next();

  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("X-XSS-Protection", "1; mode=block");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  response.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
  response.headers.set("X-DNS-Prefetch-Control", "off");
  response.headers.set("Cross-Origin-Resource-Policy", "same-origin");

  if (pathname.startsWith("/api/")) {
    for (const [k, v] of Object.entries(rateHeaders)) {
      response.headers.set(k, v);
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
