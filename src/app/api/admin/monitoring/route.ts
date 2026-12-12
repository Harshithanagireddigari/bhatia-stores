import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getSystemTelemetry } from "@/lib/monitoring";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const telemetry = await getSystemTelemetry();
  return NextResponse.json(telemetry);
}
