import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { products, storeSettings } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { isRateLimited } from "@/lib/rate-limit";
import { cachedFetch } from "@/lib/server-cache";
import { recordVisitorEntry, type VisitorLogEntry } from "@/lib/visitor-buffer";

export type { VisitorLogEntry };

function parseDevice(ua: string): string {
  if (!ua) return "Web Browser";
  let os = "Desktop";
  if (/Android/i.test(ua)) os = "Android";
  else if (/iPhone/i.test(ua)) os = "iPhone";
  else if (/iPad/i.test(ua)) os = "iPad";
  else if (/Windows/i.test(ua)) os = "Windows";
  else if (/Macintosh|Mac OS/i.test(ua)) os = "Mac";
  else if (/Linux/i.test(ua)) os = "Linux";

  let browser = "Browser";
  if (/Edg/i.test(ua)) browser = "Edge";
  else if (/Chrome/i.test(ua)) browser = "Chrome";
  else if (/Safari/i.test(ua)) browser = "Safari";
  else if (/Firefox/i.test(ua)) browser = "Firefox";

  return `${browser} (${os})`;
}

function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0].trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  const cfIp = req.headers.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();
  return "127.0.0.1";
}

function derivePageTitle(rawPath: string, productName?: string | null): string {
  const [pathname, queryStr = ""] = rawPath.split("?");
  const params = new URLSearchParams(queryStr);

  if (pathname === "/" || pathname === "") return "Homepage";
  if (pathname === "/shop") {
    const cat = params.get("category");
    const search = params.get("search");
    if (cat && search) return `Shop: ${cat} ("${search}")`;
    if (cat) return `Shop: ${cat}`;
    if (search) return `Shop Search: "${search}"`;
    return "Shop Catalog";
  }
  if (pathname.startsWith("/product/")) {
    return productName ? `Product: ${productName}` : "Product Details";
  }
  if (pathname === "/cart") return "Shopping Cart";
  if (pathname === "/checkout") return "Checkout";
  if (pathname === "/wishlist") return "Wishlist";
  if (pathname === "/orders" || pathname.startsWith("/orders/")) return "Order Tracking";
  if (pathname === "/boq") return "BOQ Quotation";
  if (pathname === "/suite-builder") return "Suite Builder";
  if (pathname === "/complete-bathroom") return "Complete Bathroom";
  if (pathname === "/account") return "Customer Account";
  if (pathname === "/contact") return "Contact & Support";
  if (pathname === "/login") return "Customer Login";
  if (pathname === "/register") return "Customer Registration";
  if (pathname === "/returns-and-exchange") return "Returns & Exchange";
  return pathname.replace(/^\//, "").replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) || "Store Page";
}

function extractProductId(rawPath: string, bodyProductId: unknown): string | null {
  if (typeof bodyProductId === "string" && bodyProductId.trim()) {
    return bodyProductId.trim().slice(0, 120);
  }
  const [pathname] = rawPath.split("?");
  const match = pathname.match(/^\/product\/([^/?#]+)/);
  return match?.[1] ? decodeURIComponent(match[1]).slice(0, 120) : null;
}

export async function POST(req: Request) {
  try {
    if (await isRateLimited(req, "track-visit", 60, 60_000)) {
      return NextResponse.json({ success: false, restricted: false, error: "Rate limit exceeded" }, { status: 429 });
    }
    const ip = getClientIp(req);
    const body = await req.json().catch(() => ({}));
    const rawPath = typeof body.path === "string" ? body.path.trim().slice(0, 300) : "/";
    const path = rawPath.startsWith("/") ? rawPath : "/";
    const referrer = typeof body.referrer === "string" ? body.referrer.slice(0, 300) : "";
    const requestedViewType = body.viewType === "quick_view" ? "quick_view" : undefined;
    const userAgent = req.headers.get("user-agent") || "";
    const device = parseDevice(userAgent);

    const shouldTrackPublic = !path.startsWith("/admin") && !path.startsWith("/api");
    const targetProductId = shouldTrackPublic ? extractProductId(path, body.productId) : null;
    const hasSessionCookie = (req.headers.get("cookie") || "").includes("bhatia_session");

    // Use cached restricted list, single-flight cached product lookup, and buffered visitor logging
    // so 50k concurrent visitors never cause PostgreSQL row-lock pileups.
    const [user, restrictedList, foundProduct] = await Promise.all([
      hasSessionCookie ? getSessionUser() : Promise.resolve(null),
      cachedFetch("settings:restricted_users", 30_000, async () => {
        const rows = await db
          .select({ value: storeSettings.value })
          .from(storeSettings)
          .where(eq(storeSettings.key, "restricted_users"))
          .limit(1);
        return rows[0] && Array.isArray(rows[0].value)
          ? (rows[0].value as string[]).map((s) => String(s).toLowerCase().trim())
          : [];
      }),
      targetProductId
        ? cachedFetch(`products:meta:${targetProductId}`, 60_000, async () => {
            const rows = await db
              .select({
                id: products.id,
                name: products.name,
                category: products.category,
                image: products.image,
                price: products.price,
              })
              .from(products)
              .where(eq(products.id, targetProductId))
              .limit(1);
            return rows[0] ?? null;
          })
        : Promise.resolve(null),
    ]);

    const isIpRestricted = restrictedList.includes(ip.toLowerCase());
    const isEmailRestricted = user?.email ? restrictedList.includes(user.email.toLowerCase()) : false;
    const isUserIdRestricted = user?.id ? restrictedList.includes(user.id.toLowerCase()) : false;

    const isRestricted = user?.role === "admin" ? false : isIpRestricted || isEmailRestricted || isUserIdRestricted;

    // Don't record admin panel visits in public visitor logs
    if (shouldTrackPublic) {
      const productMeta = foundProduct;
      const viewType: "page" | "product" | "quick_view" =
        requestedViewType || (productMeta ? "product" : "page");

      const newEntry: VisitorLogEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        ip,
        path,
        pageTitle: derivePageTitle(path, productMeta?.name),
        referrer,
        device,
        userName: user?.name || "Guest Visitor",
        userEmail: user?.email || null,
        userId: user?.id || null,
        productId: productMeta?.id || targetProductId || null,
        productName: productMeta?.name || null,
        productCategory: productMeta?.category || null,
        productImage: productMeta?.image || null,
        productPrice: productMeta?.price || null,
        viewType,
        timestamp: new Date().toISOString(),
      };

      await recordVisitorEntry(newEntry);
    }

    return NextResponse.json({
      success: true,
      restricted: isRestricted,
      ip,
    });
  } catch (error) {
    console.error("Visit tracking error:", error);
    return NextResponse.json({ success: false, restricted: false }, { status: 500 });
  }
}
