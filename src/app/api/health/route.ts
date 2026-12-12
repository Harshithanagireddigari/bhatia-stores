import { db } from "@/db";
import { sql } from "drizzle-orm";
import { getQueueStats } from "@/lib/task-queue";

export const dynamic = "force-dynamic";

export async function GET() {
  const started = Date.now();
  try {
    await db.execute(sql`select 1`);
    const dbLatencyMs = Date.now() - started;
    const queue = getQueueStats();
    return Response.json({
      ok: true,
      status: "healthy",
      dbLatencyMs,
      uptimeSeconds: Math.floor(process.uptime()),
      queuePending: queue.pending,
    });
  } catch {
    return Response.json(
      { ok: false, status: "unhealthy", dbLatencyMs: Date.now() - started },
      { status: 503 }
    );
  }
}
