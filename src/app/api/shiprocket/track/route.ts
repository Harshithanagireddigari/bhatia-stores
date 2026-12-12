import { NextResponse } from "next/server";
import { trackShiprocketByAwb } from "@/lib/shiprocket";
import { isRateLimited } from "@/lib/rate-limit";

export async function GET(req: Request) {
  if (await isRateLimited(req, "shiprocket-track", 30, 15 * 60_000)) {
    return NextResponse.json({ error: "Too many tracking requests. Please try again later." }, { status: 429 });
  }
  const { searchParams } = new URL(req.url);
  const awb = searchParams.get("awb");

  if (!awb) {
    return NextResponse.json({ error: "awb query parameter is required" }, { status: 400 });
  }

  try {
    const trackingData = await trackShiprocketByAwb(awb);
    if (!trackingData) {
      return NextResponse.json({ error: "Tracking information not found" }, { status: 404 });
    }

    return NextResponse.json(trackingData);
  } catch (error) {
    console.error("Tracking API error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
