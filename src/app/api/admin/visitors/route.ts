import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { storeSettings } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { clearVisitorLogs, getLiveVisitorLogs } from "@/lib/visitor-buffer";

export async function GET() {
  const user = await getSessionUser();
  if (user?.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  try {
    const [visitors, restrictedRecord] = await Promise.all([
      getLiveVisitorLogs(),
      db
        .select({ value: storeSettings.value })
        .from(storeSettings)
        .where(eq(storeSettings.key, "restricted_users"))
        .limit(1),
    ]);

    const restrictedUsers: string[] =
      restrictedRecord[0] && Array.isArray(restrictedRecord[0].value)
        ? (restrictedRecord[0].value as string[])
        : [];

    // Aggregate top visited pages & top visited products
    const pageCounts = new Map<string, { path: string; pageTitle: string; count: number; lastVisited: string }>();
    const productCounts = new Map<
      string,
      {
        productId: string;
        productName: string;
        productCategory: string | null;
        productImage: string | null;
        productPrice: string | null;
        count: number;
        lastVisited: string;
      }
    >();
    const uniqueSet = new Set<string>();
    let productViews = 0;

    for (const v of visitors) {
      uniqueSet.add(v.userId || v.userEmail || v.ip);

      const pageKey = v.path || "/";
      const existingPage = pageCounts.get(pageKey);
      if (existingPage) {
        existingPage.count += 1;
      } else {
        pageCounts.set(pageKey, {
          path: pageKey,
          pageTitle: v.pageTitle || pageKey,
          count: 1,
          lastVisited: v.timestamp,
        });
      }

      if (v.productId && v.productName) {
        productViews += 1;
        const existingProduct = productCounts.get(v.productId);
        if (existingProduct) {
          existingProduct.count += 1;
        } else {
          productCounts.set(v.productId, {
            productId: v.productId,
            productName: v.productName,
            productCategory: v.productCategory || null,
            productImage: v.productImage || null,
            productPrice: v.productPrice || null,
            count: 1,
            lastVisited: v.timestamp,
          });
        }
      }
    }

    const topPages = Array.from(pageCounts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    const topProducts = Array.from(productCounts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return NextResponse.json({
      visitors,
      restrictedUsers,
      summary: {
        totalVisits: visitors.length,
        productViews,
        uniqueVisitors: uniqueSet.size,
        topPages,
        topProducts,
      },
    });
  } catch (error) {
    console.error("Admin visitors fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch visitors" }, { status: 500 });
  }
}

export async function DELETE() {
  const user = await getSessionUser();
  if (user?.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  try {
    await clearVisitorLogs();

    return NextResponse.json({ success: true, message: "Visitor logs cleared successfully." });
  } catch (error) {
    console.error("Admin clear visitors error:", error);
    return NextResponse.json({ error: "Failed to clear visitor logs" }, { status: 500 });
  }
}
