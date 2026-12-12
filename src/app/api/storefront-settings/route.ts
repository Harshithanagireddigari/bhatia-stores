import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { storeSettings } from "@/db/schema";
import { getBillingSettings, type StoreControls } from "@/lib/order-pricing";
import { cachedFetch } from "@/lib/server-cache";

/**
 * Safe public checkout settings. Administrative contact and logistics secrets
 * remain available only through the protected admin settings endpoint.
 */
export async function GET() {
  const payload = await cachedFetch("settings:storefront", 60_000, async () => {
    const [record] = await db
      .select({ value: storeSettings.value })
      .from(storeSettings)
      .where(eq(storeSettings.key, "store"))
      .limit(1);

    const controls = (record?.value || {}) as StoreControls;
    const billing = getBillingSettings(controls);

    return {
      prepaidEnabled: controls.prepaidEnabled !== false,
      codEnabled: controls.codEnabled !== false,
      codLimit: typeof controls.codLimit === "string" ? controls.codLimit : "",
      ...billing,
    };
  });

  const response = NextResponse.json(payload);
  response.headers.set("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
  return response;
}
