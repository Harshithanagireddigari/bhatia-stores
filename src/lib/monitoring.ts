import { sql } from "drizzle-orm";
import { db, pool } from "@/db";
import { getCacheStats } from "@/lib/server-cache";
import { getQueueStats } from "@/lib/task-queue";

type LatencySample = {
  route: string;
  durationMs: number;
  status: number;
  at: number;
};

type GlobalMonitoringState = {
  startedAt: number;
  samples: LatencySample[];
  totalRequests: number;
  errorRequests: number;
};

const MAX_SAMPLES = 250;

const globalMonitor = globalThis as typeof globalThis & {
  __bhatiaMonitoring?: GlobalMonitoringState;
};

function getMonitorState(): GlobalMonitoringState {
  if (!globalMonitor.__bhatiaMonitoring) {
    globalMonitor.__bhatiaMonitoring = {
      startedAt: Date.now(),
      samples: [],
      totalRequests: 0,
      errorRequests: 0,
    };
  }
  return globalMonitor.__bhatiaMonitoring;
}

export function recordRequestMetric(route: string, durationMs: number, status: number): void {
  const state = getMonitorState();
  state.totalRequests += 1;
  if (status >= 500) state.errorRequests += 1;

  state.samples.push({
    route,
    durationMs: Math.round(durationMs),
    status,
    at: Date.now(),
  });
  if (state.samples.length > MAX_SAMPLES) {
    state.samples.splice(0, state.samples.length - MAX_SAMPLES);
  }
}

export async function getSystemTelemetry() {
  const state = getMonitorState();
  const dbStart = Date.now();
  let dbConnected = true;
  let dbLatencyMs = 0;

  try {
    await db.execute(sql`select 1`);
    dbLatencyMs = Date.now() - dbStart;
  } catch {
    dbConnected = false;
    dbLatencyMs = Date.now() - dbStart;
  }

  const durations = state.samples.map((s) => s.durationMs).sort((a, b) => a - b);
  const avgLatencyMs =
    durations.length > 0
      ? Math.round(durations.reduce((sum, v) => sum + v, 0) / durations.length)
      : 0;
  const p95Index = Math.max(0, Math.floor(durations.length * 0.95) - 1);
  const p95LatencyMs = durations.length > 0 ? durations[p95Index] : 0;
  const slowRequests = state.samples.filter((s) => s.durationMs > 500).slice(-5).reverse();

  const mem = process.memoryUsage();

  return {
    status: dbConnected ? "healthy" : "degraded",
    uptimeSeconds: Math.floor((Date.now() - state.startedAt) / 1000),
    database: {
      connected: dbConnected,
      pingMs: dbLatencyMs,
      poolTotal: pool.totalCount,
      poolIdle: pool.idleCount,
      poolWaiting: pool.waitingCount,
    },
    cache: getCacheStats(),
    queue: getQueueStats(),
    traffic: {
      totalRecorded: state.totalRequests,
      serverErrors: state.errorRequests,
      avgLatencyMs,
      p95LatencyMs,
      slowRequests,
    },
    memory: {
      rssMb: Math.round(mem.rss / (1024 * 1024)),
      heapUsedMb: Math.round(mem.heapUsed / (1024 * 1024)),
      heapTotalMb: Math.round(mem.heapTotal / (1024 * 1024)),
    },
    distributedSync: {
      redisConfigured: Boolean(process.env.REDIS_URL || process.env.UPSTASH_REDIS_REST_URL),
    },
  };
}
