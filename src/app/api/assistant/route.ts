import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { categories, coupons, offers, orders, products } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { isRateLimited } from "@/lib/rate-limit";
import { detectInjectionPatterns } from "@/lib/security";
import { cachedFetch } from "@/lib/server-cache";

export type AssistantProductCard = {
  id: string;
  name: string;
  price: string;
  category: string;
  image: string;
  stock: number;
};

export type AssistantAction = {
  label: string;
  href?: string;
  copyText?: string;
  external?: boolean;
};

export type AssistantResponsePayload = {
  reply: string;
  products?: AssistantProductCard[];
  actions?: AssistantAction[];
  suggestions?: string[];
};

const SYNONYM_GROUPS: Array<{ triggers: string[]; expands: string[] }> = [
  { triggers: ["tap", "taps", "faucet", "faucets", "mixer", "mixers", "bibcock", "pillar"], expands: ["faucet", "faucets", "tap", "taps", "fitting", "fittings", "mixer"] },
  { triggers: ["basin", "basins", "washbasin", "washbasins", "sink", "sinks"], expands: ["basin", "wash", "sanitaryware", "sink", "kitchen"] },
  { triggers: ["toilet", "toilets", "wc", "commode", "commodes", "closet", "pan"], expands: ["toilet", "wc", "sanitaryware", "cistern"] },
  { triggers: ["tile", "tiles", "flooring", "marble", "granite", "vitrified", "ceramic", "step", "riser"], expands: ["tile", "tiles", "floor", "wall", "bathroom", "step", "riser"] },
  { triggers: ["shower", "showers", "bathware", "rain", "panel", "diverter"], expands: ["shower", "bathware", "fitting", "fittings"] },
  { triggers: ["mirror", "cabinet", "shelf", "towel", "holder", "dispenser", "accessory", "accessories"], expands: ["accessory", "accessories", "bathroom"] },
  { triggers: ["pipe", "valve", "adhesive", "grout", "tool", "hardware", "essential"], expands: ["hardware", "essential", "essentials", "valve"] },
  { triggers: ["sensor", "automatic", "touchless", "smart"], expands: ["sensor", "automatic"] },
];

const STOP_WORDS = new Set([
  "a", "an", "the", "is", "are", "was", "were", "do", "does", "did", "can", "could", "would", "should",
  "i", "me", "my", "we", "you", "your", "for", "of", "in", "on", "at", "to", "from", "with", "about",
  "show", "find", "get", "give", "need", "want", "looking", "search", "suggest", "recommend", "best",
  "good", "nice", "please", "pls", "me", "under", "below", "less", "than", "above", "over", "between",
  "and", "or", "rupees", "rs", "inr", "price", "cost", "rate", "rates", "much", "how", "what", "which",
  "have", "has", "any", "some", "all", "products", "product", "items", "item", "buy",
]);

function formatRupees(value: string | number): string {
  const num = Number(value);
  if (!Number.isFinite(num)) return `₹${value}`;
  return `₹${num.toLocaleString("en-IN")}`;
}

function parsePriceIntent(lower: string): { maxPrice?: number; minPrice?: number; sortBy?: "cheap" | "premium" } {
  let maxPrice: number | undefined;
  let minPrice: number | undefined;
  let sortBy: "cheap" | "premium" | undefined;

  const betweenMatch = lower.match(/between\s*[₹rs.\s]*(\d[\d,]*)\s*(?:and|to|-)\s*[₹rs.\s]*(\d[\d,]*)/i);
  if (betweenMatch) {
    const a = Number(betweenMatch[1].replace(/,/g, ""));
    const b = Number(betweenMatch[2].replace(/,/g, ""));
    if (Number.isFinite(a) && Number.isFinite(b)) {
      minPrice = Math.min(a, b);
      maxPrice = Math.max(a, b);
    }
  }

  const underMatch = lower.match(/(?:under|below|less than|upto|up to|within|budget of|max)\s*[₹rs.\s]*(\d[\d,]*)/i);
  if (underMatch) {
    const val = Number(underMatch[1].replace(/,/g, ""));
    if (Number.isFinite(val) && val > 0) maxPrice = val;
  }

  const aboveMatch = lower.match(/(?:above|over|more than|starting|min)\s*[₹rs.\s]*(\d[\d,]*)/i);
  if (aboveMatch) {
    const val = Number(aboveMatch[1].replace(/,/g, ""));
    if (Number.isFinite(val) && val > 0) minPrice = val;
  }

  if (/\b(cheap|cheapest|lowest|affordable|budget|economical|low price)\b/i.test(lower)) {
    sortBy = "cheap";
  } else if (/\b(expensive|luxury|premium|top end|high end|costliest)\b/i.test(lower)) {
    sortBy = "premium";
  }

  return { maxPrice, minPrice, sortBy };
}

function tokenizeQuery(lower: string): string[] {
  const rawTokens = lower
    .replace(/[₹,?!.;:'"()]/g, " ")
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t) && !/^\d+$/.test(t));

  const expanded = new Set(rawTokens);
  for (const token of rawTokens) {
    for (const group of SYNONYM_GROUPS) {
      if (group.triggers.includes(token)) {
        for (const syn of group.expands) expanded.add(syn);
      }
    }
  }
  return Array.from(expanded);
}

async function lookupPincode(pincode: string): Promise<{ city: string; state: string; deliveryAvailable: boolean } | null> {
  try {
    const res = await fetch(`https://api.postalpincode.in/pincode/${pincode}`, {
      headers: { "User-Agent": "BhatiaStoresAssistant/1.0" },
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (Array.isArray(data) && data[0]?.Status === "Success") {
      const offices = data[0].PostOffice || [];
      if (offices.length > 0) {
        return {
          city: offices[0].District || offices[0].Division || offices[0].Name || "",
          state: offices[0].State || "",
          deliveryAvailable: offices.some((po: { DeliveryStatus?: string }) => po.DeliveryStatus === "Delivery"),
        };
      }
    }
  } catch {
    return null;
  }
  return null;
}

export async function POST(req: NextRequest) {
  try {
    if (await isRateLimited(req, "assistant", 40, 60_000)) {
      return NextResponse.json(
        { error: "Too many assistant messages. Please wait a moment." },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const rawMessage = typeof body.message === "string" ? body.message.trim().slice(0, 600) : "";

    if (!rawMessage) {
      return NextResponse.json({ error: "Please enter a message." }, { status: 400 });
    }

    if (detectInjectionPatterns(rawMessage)) {
      return NextResponse.json({ error: "Invalid input detected." }, { status: 403 });
    }

    const lower = rawMessage.toLowerCase();

    const hasSessionCookie = (req.headers.get("cookie") || "").includes("bhatia_session");

    // Fetch live store catalog, categories, coupons, offers from single-flight cache in parallel
    const [allProducts, activeCategories, activeCoupons, activeOffers, user] = await Promise.all([
      cachedFetch("assistant:products", 60_000, () =>
        db
          .select({
            id: products.id,
            name: products.name,
            description: products.description,
            price: products.price,
            image: products.image,
            category: products.category,
            brand: products.brand,
            finish: products.finish,
            mountType: products.mountType,
            material: products.material,
            warranty: products.warranty,
            waterSaving: products.waterSaving,
            antiRust: products.antiRust,
            sensorType: products.sensorType,
            stock: products.stock,
            isFeatured: products.isFeatured,
          })
          .from(products)
          .orderBy(products.sortOrder, products.createdAt)
      ),
      cachedFetch("assistant:categories", 60_000, () =>
        db
          .select({
            name: categories.name,
            slug: categories.slug,
            description: categories.description,
          })
          .from(categories)
          .where(eq(categories.isVisible, 1))
      ),
      cachedFetch("assistant:coupons", 60_000, () =>
        db
          .select({
            code: coupons.code,
            discountType: coupons.discountType,
            discountValue: coupons.discountValue,
            isFirstOrderOnly: coupons.isFirstOrderOnly,
            minOrderAmount: coupons.minOrderAmount,
            expiryDate: coupons.expiryDate,
          })
          .from(coupons)
          .where(eq(coupons.isActive, 1))
      ),
      cachedFetch("assistant:offers", 60_000, () =>
        db
          .select({
            title: offers.title,
            code: offers.code,
            discountType: offers.discountType,
            discountValue: offers.discountValue,
          })
          .from(offers)
          .where(eq(offers.isActive, 1))
      ),
      hasSessionCookie ? getSessionUser() : Promise.resolve(null),
    ]);

    const userOrders = user
      ? await db
          .select({
            id: orders.id,
            status: orders.status,
            total: orders.total,
            city: orders.city,
            createdAt: orders.createdAt,
            trackingUrl: orders.trackingUrl,
          })
          .from(orders)
          .where(eq(orders.userId, user.id))
          .orderBy(desc(orders.createdAt))
          .limit(3)
      : [];

    const toCard = (p: (typeof allProducts)[number]): AssistantProductCard => ({
      id: p.id,
      name: p.name,
      price: p.price,
      category: p.category,
      image: p.image,
      stock: p.stock,
    });

    // 1. Tile / Room Area Calculator (e.g., "10x12 ft", "150 sq ft", "calculate tiles")
    const dimsMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:x|\*|by)\s*(\d+(?:\.\d+)?)\s*(?:ft|feet|foot|sq)?/i);
    const sqftMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:sq\.?\s*ft|sqft|square\s*feet)/i);
    if (dimsMatch || sqftMatch || /\b(calculate|estimator|area|how many tiles|tile quantity|sq\s*ft)\b/i.test(lower)) {
      const tileItems = allProducts
        .filter((p) => p.category.toLowerCase().includes("tile") || p.name.toLowerCase().includes("tile"))
        .slice(0, 4)
        .map(toCard);

      if (dimsMatch || sqftMatch) {
        const area = dimsMatch
          ? Number(dimsMatch[1]) * Number(dimsMatch[2])
          : Number(sqftMatch![1]);
        const withWastage = Math.ceil(area * 1.1);
        const standardBoxSqft = 16; // common 2x2 ft (4 tiles/box = 16 sq ft) reference
        const estimatedBoxes = Math.ceil(withWastage / standardBoxSqft);

        return NextResponse.json({
          reply:
            `For a ${Math.round(area)} sq.ft space, we recommend ordering **${withWastage} sq.ft** of tiles (includes a 10% cutting & wastage buffer).\n\n` +
            `• For standard 2×2 ft tiles (~16 sq.ft/box), that's roughly **${estimatedBoxes} boxes**.\n` +
            `• Want exact box counts for your chosen tile size or adhesive estimate? Submit a quick BOQ quote and our team will calculate it for you.`,
          products: tileItems,
          actions: [
            { label: "Browse Tiles", href: "/shop?category=Floor%20Tiles" },
            { label: "Request BOQ Quote", href: "/boq" },
          ],
          suggestions: ["Show floor tiles under ₹1,500", "Request bulk BOQ pricing", "Active coupon codes"],
        } satisfies AssistantResponsePayload);
      }

      return NextResponse.json({
        reply:
          "Sure! Tell me your room dimensions (for example `10x12 ft` or `180 sq ft`) and I'll calculate how much tile area + 10% cutting allowance you'll need.\n\nHere are some popular tiles from our catalog:",
        products: tileItems,
        actions: [{ label: "Open BOQ Quote", href: "/boq" }],
        suggestions: ["Calculate tiles for 10x12 ft", "Calculate tiles for 150 sq ft", "Show bathroom tiles"],
      } satisfies AssistantResponsePayload);
    }

    // 2. Pincode / Delivery Check (6-digit code)
    const pincodeMatch = rawMessage.match(/\b(\d{6})\b/);
    if (pincodeMatch || /\b(pincode|pin code|deliver to|shipping to|all india|delivery time|how long.*deliver)\b/i.test(lower)) {
      if (pincodeMatch) {
        const code = pincodeMatch[1];
        const info = await lookupPincode(code);
        if (info) {
          return NextResponse.json({
            reply: info.deliveryAvailable
              ? `Great news! Pincode **${code}** (${info.city}${info.state ? `, ${info.state}` : ""}) is serviceable for All-India delivery.\n\n• Estimated dispatch: 24–48 hours\n• Transit time: typically 3–6 business days with insured fragile-safe packaging.`
              : `We found pincode **${code}** (${info.city}${info.state ? `, ${info.state}` : ""}), though standard postal delivery showed limited serviceability. Please reach out on WhatsApp with your items so we can arrange dedicated transport.`,
            actions: [
              { label: "Shop Now", href: "/shop" },
              { label: "WhatsApp Transport Help", href: `https://wa.me/919120435950?text=${encodeURIComponent(`Hi, checking delivery to pincode ${code}`)}`, external: true },
            ],
            suggestions: ["Check my order status", "Show active coupons", "Browse best sellers"],
          } satisfies AssistantResponsePayload);
        }
        return NextResponse.json({
          reply: `We checked pincode **${code}** — All-India delivery is available across major serviceable regions. You can also verify live availability right on checkout or confirm heavy tile transport on WhatsApp.`,
          actions: [
            { label: "Go to Checkout", href: "/checkout" },
            { label: "WhatsApp Support", href: "https://wa.me/919120435950", external: true },
          ],
        } satisfies AssistantResponsePayload);
      }

      return NextResponse.json({
        reply:
          "We deliver across India with insured fragile-safe packaging! Typically orders dispatch within 24–48 hours and arrive in **3–6 business days** depending on location.\n\nDrop your **6-digit pincode** right here (e.g. `226001` or `110001`) and I'll check serviceability for your city!",
        actions: [{ label: "Explore Catalog", href: "/shop" }],
        suggestions: ["Deliver to 110001", "Check my order status", "Returns & damaged transit policy"],
      } satisfies AssistantResponsePayload);
    }

    // 3. Order Status / Tracking
    if (/\b(order|orders|track|tracking|shipment|dispatch|where is my|ordered|awb)\b/i.test(lower)) {
      if (user && userOrders.length > 0) {
        const lines = userOrders.map(
          (o) => `• **#${o.id.slice(0, 8)}** — ${o.status.toUpperCase()} · ${formatRupees(o.total)} (${o.city})`
        );
        return NextResponse.json({
          reply: `Hi ${user.name}, here are your recent orders:\n\n${lines.join("\n")}\n\nOpen **My Orders** below for live courier tracking, OTP delivery verification, or return/exchange requests.`,
          actions: [
            { label: "View My Orders", href: "/orders" },
            ...(userOrders[0]?.trackingUrl ? [{ label: "Track Latest Shipment", href: userOrders[0].trackingUrl, external: true }] : []),
          ],
          suggestions: ["Request a return or exchange", "Shop more products", "Talk to human support"],
        } satisfies AssistantResponsePayload);
      }

      if (user) {
        return NextResponse.json({
          reply: `Hi ${user.name}, you don't have any placed orders yet. Once you checkout, you can track every shipment step live from **My Orders**.`,
          actions: [
            { label: "Browse Shop", href: "/shop" },
            { label: "Open My Orders", href: "/orders" },
          ],
          suggestions: ["Show active coupon codes", "Recommend popular products", "Build a bathroom suite"],
        } satisfies AssistantResponsePayload);
      }

      return NextResponse.json({
        reply:
          "To view your live order status and courier tracking details, sign in to your account or visit **My Orders**.\n\nHave an order ID handy and need urgent help? Our support desk on WhatsApp can look it up right away.",
        actions: [
          { label: "Sign In", href: "/login" },
          { label: "Go to My Orders", href: "/orders" },
          { label: "WhatsApp Order Help", href: "https://wa.me/919120435950", external: true },
        ],
        suggestions: ["Show active offers", "Forgot my password", "Browse shop"],
      } satisfies AssistantResponsePayload);
    }

    // 4. Coupons, Offers & Discounts
    if (/\b(offer|offers|coupon|coupons|discount|discounts|promo|code|deal|deals|sale)\b/i.test(lower)) {
      const couponLines = activeCoupons.map((c) => {
        const amount = c.discountType === "percentage" ? `${c.discountValue}% OFF` : `${formatRupees(c.discountValue)} OFF`;
        const min = Number(c.minOrderAmount || 0) > 0 ? ` (min. order ${formatRupees(c.minOrderAmount!)})` : "";
        const first = c.isFirstOrderOnly === 1 ? " · First order only" : "";
        return `• **${c.code}** — ${amount}${min}${first}`;
      });
      const offerLines = activeOffers
        .filter((o) => o.code)
        .map((o) => `• **${o.code}** — ${o.title}`);

      const combined = [...couponLines, ...offerLines];
      const copyActions: AssistantAction[] = activeCoupons.slice(0, 2).map((c) => ({
        label: `Copy ${c.code}`,
        copyText: c.code,
      }));

      return NextResponse.json({
        reply:
          combined.length > 0
            ? `Here are our current active offers & coupon codes:\n\n${combined.join("\n")}\n\nYou can apply any code directly at Checkout!`
            : "Our showroom prices are already offered at certified direct rates! For bulk, architect, or renovation orders, you can request a custom discounted **BOQ Quote**.",
        actions: [...copyActions, { label: "Go to Shop", href: "/shop" }, { label: "Request BOQ Quote", href: "/boq" }],
        suggestions: ["Find faucets under ₹2,000", "How do I use a coupon?", "Show bathroom tiles"],
      } satisfies AssistantResponsePayload);
    }

    // 5. BOQ / Bulk / Contractor / Suite Builder
    if (/\b(boq|bulk|quote|quotation|architect|contractor|wholesale|builder|project|renovation|complete bathroom|suite)\b/i.test(lower)) {
      return NextResponse.json({
        reply:
          "Planning a home build, bathroom renovation, or commercial project? We offer dedicated tools:\n\n" +
          "• **BOQ Quote (`/boq`)**: Upload your requirements or project list for custom bulk/contractor pricing & GST billing.\n" +
          "• **Suite Completion (`/complete-bathroom`)**: Curated matching faucets, basins, showers, and WCs packaged together cleanly.\n\nWhich would you like to explore?",
        actions: [
          { label: "Request BOQ Quote", href: "/boq" },
          { label: "Suite Completion", href: "/complete-bathroom" },
          { label: "WhatsApp Project Desk", href: "https://wa.me/919120435950", external: true },
        ],
        suggestions: ["Calculate tiles for 120 sq ft", "Do you provide GST invoice?", "Show best sanitaryware"],
      } satisfies AssistantResponsePayload);
    }

    // 6. Payments, UPI, Cards, COD, GST
    if (/\b(pay|payment|upi|gpay|phonepe|paytm|card|credit|debit|netbanking|razorpay|cod|cash on delivery|gst|invoice|bill)\b/i.test(lower)) {
      return NextResponse.json({
        reply:
          "Here is how payments & billing work at Bhatia Stores:\n\n" +
          "• **Online Payments**: UPI (GPay, PhonePe, Paytm), Credit/Debit Cards, and Netbanking via encrypted Razorpay Checkout.\n" +
          "• **Cash on Delivery (COD)**: Available on eligible orders at checkout.\n" +
          "• **GST & Tax Invoices**: Included with orders; for commercial/bulk GST quotes, submit a BOQ request.",
        actions: [
          { label: "View Cart", href: "/cart" },
          { label: "Checkout", href: "/checkout" },
          { label: "BOQ for Bulk GST", href: "/boq" },
        ],
        suggestions: ["Check active coupon codes", "What is your return policy?", "Check delivery to 110001"],
      } satisfies AssistantResponsePayload);
    }

    // 7. Returns, Exchange, Refund, Damaged Item, Warranty
    if (/\b(return|returns|exchange|refund|broken|damaged|crack|replace|replacement|warranty|guarantee|defect)\b/i.test(lower)) {
      return NextResponse.json({
        reply:
          "We stand behind every piece with **100% Certified Genuine Quality** & safe-transit assurance:\n\n" +
          "• **Transit Damage**: If any item arrives damaged, notify us promptly with photos via **My Orders** or WhatsApp for priority replacement.\n" +
          "• **Returns & Exchanges**: Submit a return/exchange request directly from your order details page.\n" +
          "• **Manufacturer Warranty**: Most faucets & brass fittings carry multi-year manufacturer warranties (check individual product specs).",
        actions: [
          { label: "Returns & Exchange Policy", href: "/returns-and-exchange" },
          { label: "My Orders", href: "/orders" },
          { label: "WhatsApp Support", href: "https://wa.me/919120435950", external: true },
        ],
        suggestions: ["Check my order status", "Talk to human support", "Show brass faucets"],
      } satisfies AssistantResponsePayload);
    }

    // 8. Account, Login, Forgot Password, OTP, Cart, Wishlist
    if (/\b(login|sign in|signup|register|account|password|forgot|otp|cart|bag|wishlist|saved)\b/i.test(lower)) {
      if (/\b(cart|bag)\b/i.test(lower)) {
        return NextResponse.json({
          reply: "You can review item quantities, apply coupons, and proceed to checkout anytime from your **Shopping Cart**.",
          actions: [{ label: "Open Cart", href: "/cart" }, { label: "Continue Shopping", href: "/shop" }],
        } satisfies AssistantResponsePayload);
      }
      if (/\b(wishlist|saved)\b/i.test(lower)) {
        return NextResponse.json({
          reply: "All your saved tiles, sanitaryware, and fittings live in your **Wishlist** so you can compare or move them to cart later.",
          actions: [{ label: "Open Wishlist", href: "/wishlist" }, { label: "Browse Shop", href: "/shop" }],
        } satisfies AssistantResponsePayload);
      }
      return NextResponse.json({
        reply:
          "Need help accessing your account?\n\n" +
          "• **Reset Password / OTP**: OTPs are delivered directly to your registered Gmail/Email and Phone.\n" +
          "• **Note**: For security, accounts lock temporarily for 1 hour after 3 wrong password attempts.",
        actions: [
          { label: "Account Settings", href: "/account" },
          { label: "Forgot Password / OTP", href: "/forgot-password" },
          { label: "Sign In", href: "/login" },
        ],
      } satisfies AssistantResponsePayload);
    }

    // 9. Human Support / Contact / Store Info
    if (/\b(human|agent|person|executive|support|call|phone|contact|whatsapp|email|store|showroom|address|location|hours|timing)\b/i.test(lower)) {
      return NextResponse.json({
        reply:
          "You can reach **The Bhatias** showroom & support team directly:\n\n" +
          "• **Phone / WhatsApp**: `+91 91204 35950`\n" +
          "• **Email**: `info@bhatiastores.com`\n" +
          "• **Consultation**: Message us on WhatsApp for tile matching, plumbing sizing, or showroom visits.",
        actions: [
          { label: "Chat on WhatsApp", href: "https://wa.me/919120435950", external: true },
          { label: "Contact Page", href: "/contact" },
        ],
        suggestions: ["Check active offers", "Browse categories", "Request BOQ quote"],
      } satisfies AssistantResponsePayload);
    }

    // 10. Categories Overview ("what do you sell", "categories", "catalog")
    if (/\b(categories|category|what do you sell|catalogue|catalog|collection|collections|everything)\b/i.test(lower)) {
      const catNames = activeCategories.length > 0
        ? activeCategories.map((c) => `• **${c.name}**${c.description ? ` — ${c.description}` : ""}`).join("\n")
        : Array.from(new Set(allProducts.map((p) => p.category))).map((c) => `• **${c}**`).join("\n");

      return NextResponse.json({
        reply: `We carry a complete range of architectural surfaces, bathware, and hardware:\n\n${catNames}\n\nTell me any item or budget (e.g., *"wall tiles under ₹1500"* or *"matte black basin"*) and I'll show matching pieces!`,
        products: allProducts.slice(0, 4).map(toCard),
        actions: [{ label: "Explore Full Shop", href: "/shop" }],
        suggestions: ["Find faucets under ₹1,500", "Show floor tiles", "Show wash basins"],
      } satisfies AssistantResponsePayload);
    }

    // 11. Greetings / Gratitude / Farewell / Identity
    if (/^(hi|hello|hey|hii+|hola|namaste|good\s*(morning|afternoon|evening)|yo|sup)\b[!.\s]*$/i.test(rawMessage)) {
      return NextResponse.json({
        reply:
          `Hello${user?.name ? ` ${user.name}` : ""}! Welcome to **Bhatia Stores**.\n\nI can help you search our live catalog by item or budget, check active coupon codes, estimate tile quantities, verify delivery pincodes, or track your orders. What are you looking for today?`,
        actions: [
          { label: "Browse Shop", href: "/shop" },
          { label: "Active Offers", href: "/shop" },
        ],
        suggestions: ["Show best-selling products", "Faucets under ₹2,000", "Active coupon codes", "Check delivery to 110001"],
      } satisfies AssistantResponsePayload);
    }

    if (/\b(thank|thanks|thx|thankyou|appreciated)\b/i.test(lower)) {
      return NextResponse.json({
        reply: "You're very welcome! Always happy to help you pick the right tiles, bathware, or hardware. Let me know anytime you need pricing, specs, or order help!",
        suggestions: ["Explore Shop", "Check my order status", "Show active coupons"],
      } satisfies AssistantResponsePayload);
    }

    if (/\b(bye|goodbye|see you|good night|cya)\b/i.test(lower)) {
      return NextResponse.json({
        reply: "Thank you for visiting Bhatia Stores! Whenever you're ready to shop or need a quick quote, I'm right here.",
      } satisfies AssistantResponsePayload);
    }

    if (/\b(who are you|what are you|what can you do|how can you help|help me)\b/i.test(lower)) {
      return NextResponse.json({
        reply:
          "I'm **Bhatia AI**, your store shopping concierge! Ask me anything like:\n\n" +
          "• Product & budget searches (*\"sanitaryware under ₹5000\"*, *\"anti-rust brass taps\"*)\n" +
          "• Tile quantity estimates (*\"calculate tiles for 12x15 ft room\"*)\n" +
          "• Live delivery pincode checks (*\"deliver to 226001\"*)\n" +
          "• Active coupon codes, BOQ bulk quotes, return policy, or order tracking.",
        suggestions: ["Show popular tiles", "Calculate tiles for 10x12 ft", "Show active coupons", "Check my order status"],
      } satisfies AssistantResponsePayload);
    }

    // 11b. Material Comparison, Cleaning & Renovation Advice (checked before generic catalog search)
    if (/\b(vs|versus|compare|difference|clean|cleaning|maintain|care|how to install|should i choose|better)\b/i.test(lower)) {
      const matteOrWall = allProducts
        .filter((p) => /matte|wall|floor/i.test(`${p.name} ${p.category} ${p.finish ?? ""}`))
        .slice(0, 3)
        .map(toCard);

      return NextResponse.json({
        reply:
          "Great question! Here are practical showroom tips from our specialists:\n\n" +
          "• **Matte vs Glossy Tiles**: Choose **matte / satin anti-skid tiles** for bathroom floors, stairs, and wet areas for grip; use **glossy or digital wall tiles** to brighten walls and wipe clean easily.\n" +
          "• **Brass & Chrome Fittings**: Wipe with mild soap and a soft cloth — avoid harsh acid cleaners so the finish lasts years.\n\nHere are a few popular finishes from our catalog:",
        products: matteOrWall.length > 0 ? matteOrWall : allProducts.slice(0, 3).map(toCard),
        actions: [
          { label: "Explore Shop", href: "/shop" },
          { label: "WhatsApp Advice", href: "https://wa.me/919120435950", external: true },
        ],
        suggestions: ["Show Floor Tiles under ₹1,500", "Show Wall Tiles", "Calculate tiles for 10x12 ft"],
      } satisfies AssistantResponsePayload);
    }

    // 12. Smart Live Product Search & Recommendation Engine
    const { maxPrice, minPrice, sortBy } = parsePriceIntent(lower);
    const wantsWaterSaving = /\b(water saving|eco|aerator)\b/i.test(lower);
    const wantsAntiRust = /\b(anti[\s-]?rust|rust\s*free|stainless|corrosion)\b/i.test(lower);
    const wantsSensor = /\b(sensor|touchless|automatic)\b/i.test(lower);
    const tokens = tokenizeQuery(lower);

    const scored = allProducts.map((p) => {
      const priceNum = Number(p.price) || 0;
      const haystack = `${p.name} ${p.category} ${p.description} ${p.brand ?? ""} ${p.finish ?? ""} ${p.mountType ?? ""} ${p.material ?? ""}`.toLowerCase();
      let score = 0;

      for (const token of tokens) {
        if (p.name.toLowerCase().includes(token)) score += 6;
        if (p.category.toLowerCase().includes(token)) score += 5;
        if ((p.finish ?? "").toLowerCase().includes(token)) score += 4;
        if ((p.brand ?? "").toLowerCase().includes(token)) score += 3;
        if (haystack.includes(token)) score += 2;
      }

      if (wantsWaterSaving && p.waterSaving === 1) score += 5;
      if (wantsAntiRust && p.antiRust === 1) score += 5;
      if (wantsSensor && p.sensorType === 1) score += 6;
      if (p.isFeatured === 1) score += 1;
      if (p.stock > 0) score += 1;

      const withinPrice =
        (maxPrice === undefined || priceNum <= maxPrice) &&
        (minPrice === undefined || priceNum >= minPrice);

      return { product: p, score, priceNum, withinPrice };
    });

    const hasSearchSignals = tokens.length > 0 || maxPrice !== undefined || minPrice !== undefined || sortBy !== undefined || wantsWaterSaving || wantsAntiRust || wantsSensor;

    let candidates = scored.filter((item) => {
      if (tokens.length > 0 && item.score <= 2) return false;
      return item.withinPrice;
    });

    if (candidates.length === 0 && maxPrice !== undefined && tokens.length > 0) {
      // Relax budget only if keywords matched, so we can report the closest starting price
      const keywordOnly = scored.filter((i) => i.score > 2).sort((a, b) => a.priceNum - b.priceNum);
      if (keywordOnly.length > 0) {
        const cheapest = keywordOnly[0];
        return NextResponse.json({
          reply: `We don't currently have matching items under ${formatRupees(maxPrice)}, but our closest options start at **${formatRupees(cheapest.priceNum)}**:`,
          products: keywordOnly.slice(0, 4).map((x) => toCard(x.product)),
          actions: [{ label: "Browse All in Shop", href: "/shop" }],
          suggestions: ["Show active coupon codes", "Request BOQ quote"],
        } satisfies AssistantResponsePayload);
      }

      // If the user asked for a budget under ₹X for an item carried offline at our showroom, show real items within budget + WhatsApp option
      const budgetItems = scored.filter((i) => i.withinPrice).sort((a, b) => a.priceNum - b.priceNum);
      if (budgetItems.length > 0) {
        return NextResponse.json({
          reply:
            `We didn't find exact online listings for *"${tokens[0]}"* under ${formatRupees(maxPrice)} (our showroom team also fulfills offline hardware & faucet orders via WhatsApp at **+91 91204 35950**).\n\n` +
            `Meanwhile, here are top online items available right now under ${formatRupees(maxPrice)}:`,
          products: budgetItems.slice(0, 4).map((x) => toCard(x.product)),
          actions: [
            { label: `WhatsApp for ${tokens[0]}`, href: `https://wa.me/919120435950?text=${encodeURIComponent(rawMessage)}`, external: true },
            { label: "Browse Shop", href: `/shop?maxPrice=${maxPrice}` },
          ],
          suggestions: ["Show Floor Tiles under ₹1,500", "Show Wall Tiles", "Show categories"],
        } satisfies AssistantResponsePayload);
      }
    }

    if (candidates.length > 0 && hasSearchSignals) {
      candidates.sort((a, b) => {
        if (sortBy === "cheap") return a.priceNum - b.priceNum || b.score - a.score;
        if (sortBy === "premium") return b.priceNum - a.priceNum || b.score - a.score;
        return b.score - a.score || a.priceNum - b.priceNum;
      });

      const top = candidates.slice(0, 4).map((c) => c.product);
      const topCategory = top[0]?.category;
      const shopParams = new URLSearchParams();
      if (topCategory && candidates.slice(0, 3).every((c) => c.product.category === topCategory)) {
        shopParams.set("category", topCategory);
      } else if (tokens[0]) {
        shopParams.set("search", rawMessage.slice(0, 60));
      }
      if (maxPrice !== undefined) shopParams.set("maxPrice", String(maxPrice));

      const priceRangeText =
        maxPrice !== undefined
          ? ` under ${formatRupees(maxPrice)}`
          : minPrice !== undefined
            ? ` above ${formatRupees(minPrice)}`
            : "";

      return NextResponse.json({
        reply: `I found **${candidates.length}** matching product${candidates.length === 1 ? "" : "s"}${priceRangeText}. Here are the top picks from our catalog — click any card to view full specs & order:`,
        products: top.map(toCard),
        actions: [{ label: "Open in Shop", href: shopParams.size ? `/shop?${shopParams.toString()}` : "/shop" }],
        suggestions: ["Show active coupon codes", "Calculate tile quantity", "Check delivery pincode"],
      } satisfies AssistantResponsePayload);
    }

    // 13. Practical Renovation / Tile / Bathware Advice for General Questions
    if (/\b(matte|glossy|clean|cleaning|maintain|care|install|installation|size|thickness|waterproof|bathroom|kitchen|floor|wall)\b/i.test(lower)) {
      return NextResponse.json({
        reply:
          "Great question! Here are quick showroom tips from our specialists:\n\n" +
          "• **Matte vs Glossy Tiles**: Use **matte / anti-skid tiles** for bathroom & balcony floors for grip, and **glossy or satin tiles** on walls to reflect light and wipe clean effortlessly.\n" +
          "• **Brass & Chrome Fittings**: Clean gently with mild soap & a soft microfiber cloth — avoid harsh acid cleaners to preserve the finish.\n\nShare your room type or budget if you'd like specific product picks!",
        products: allProducts.filter((p) => p.isFeatured === 1 || p.stock > 0).slice(0, 3).map(toCard),
        actions: [
          { label: "Explore Shop", href: "/shop" },
          { label: "WhatsApp Advice", href: "https://wa.me/919120435950", external: true },
        ],
        suggestions: ["Show matte floor tiles", "Show wall tiles", "Calculate tiles for 10x12 ft"],
      } satisfies AssistantResponsePayload);
    }

    // 14. Optional External AI Fallback if configured, else Helpful Concierge Catch-All
    const featured = allProducts.filter((p) => p.isFeatured === 1).slice(0, 3);
    const picks = (featured.length > 0 ? featured : allProducts.slice(0, 3)).map(toCard);

    return NextResponse.json({
      reply:
        `Thanks for reaching out about *"${rawMessage}"*! While I specialize in Bhatia Stores tiles, sanitaryware, faucets, orders, and quotes, I can help you right away with:\n\n` +
        `• Finding products by category, finish, or budget (e.g. *"show tiles under ₹1500"*)\n` +
        `• Checking delivery to your 6-digit pincode or calculating room tile area\n` +
        `• Checking active discounts, order status, returns, or connecting you with our human team on WhatsApp.`,
      products: picks,
      actions: [
        { label: "Browse Shop", href: "/shop" },
        { label: "Ask on WhatsApp", href: `https://wa.me/919120435950?text=${encodeURIComponent(rawMessage)}`, external: true },
      ],
      suggestions: ["Show categories", "Active coupon codes", "Calculate tiles for 10x12 ft", "Check my order status"],
    } satisfies AssistantResponsePayload);
  } catch (error) {
    console.error("Assistant API error:", error);
    return NextResponse.json(
      {
        reply: "Sorry, I hit a quick snag checking our store catalog. You can browse the shop directly or reach us on WhatsApp at +91 91204 35950.",
        actions: [
          { label: "Open Shop", href: "/shop" },
          { label: "WhatsApp Support", href: "https://wa.me/919120435950", external: true },
        ],
      } satisfies AssistantResponsePayload,
      { status: 200 }
    );
  }
}
