import { eq } from "drizzle-orm";
import { db } from "@/db";
import { storeSettings } from "@/db/schema";

export interface VisitorLogEntry {
  id: string;
  ip: string;
  path: string;
  pageTitle?: string;
  referrer: string;
  device: string;
  userName: string;
  userEmail: string | null;
  userId: string | null;
  productId?: string | null;
  productName?: string | null;
  productCategory?: string | null;
  productImage?: string | null;
  productPrice?: string | null;
  viewType?: "page" | "product" | "quick_view";
  timestamp: string;
}

const MAX_VISITOR_LOGS = 250;
const FLUSH_DEBOUNCE_MS = 10_000;

type VisitorBufferState = {
  logs: VisitorLogEntry[];
  hydrated: boolean;
  hydrating: Promise<void> | null;
  flushTimer: ReturnType<typeof setTimeout> | null;
  flushing: boolean;
  dirty: boolean;
};

const globalVisitor = globalThis as typeof globalThis & {
  __bhatiaVisitorBuffer?: VisitorBufferState;
};

function getBuffer(): VisitorBufferState {
  if (!globalVisitor.__bhatiaVisitorBuffer) {
    globalVisitor.__bhatiaVisitorBuffer = {
      logs: [],
      hydrated: false,
      hydrating: null,
      flushTimer: null,
      flushing: false,
      dirty: false,
    };
  }
  return globalVisitor.__bhatiaVisitorBuffer;
}

async function ensureHydrated(): Promise<VisitorBufferState> {
  const state = getBuffer();
  if (state.hydrated) return state;

  if (!state.hydrating) {
    state.hydrating = db
      .select({ value: storeSettings.value })
      .from(storeSettings)
      .where(eq(storeSettings.key, "visitor_logs"))
      .limit(1)
      .then((rows) => {
        const dbLogs =
          rows[0] && Array.isArray(rows[0].value)
            ? (rows[0].value as VisitorLogEntry[])
            : [];
        if (state.logs.length === 0) {
          state.logs = dbLogs.slice(0, MAX_VISITOR_LOGS);
        } else if (dbLogs.length > 0) {
          const seen = new Set(state.logs.map((entry) => entry.id));
          const merged = [...state.logs, ...dbLogs.filter((entry) => !seen.has(entry.id))];
          state.logs = merged.slice(0, MAX_VISITOR_LOGS);
        }
        state.hydrated = true;
      })
      .catch(() => {
        state.hydrated = true;
      })
      .finally(() => {
        state.hydrating = null;
      });
  }

  await state.hydrating;
  return state;
}

async function flushToDatabase(): Promise<void> {
  const state = getBuffer();
  if (state.flushing || !state.dirty) return;
  state.flushing = true;
  state.dirty = false;
  const snapshot = state.logs.slice(0, MAX_VISITOR_LOGS);

  try {
    const existing = await db
      .select({ key: storeSettings.key })
      .from(storeSettings)
      .where(eq(storeSettings.key, "visitor_logs"))
      .limit(1);

    if (existing[0]) {
      await db
        .update(storeSettings)
        .set({ value: snapshot, updatedAt: new Date() })
        .where(eq(storeSettings.key, "visitor_logs"));
    } else {
      await db.insert(storeSettings).values({
        key: "visitor_logs",
        value: snapshot,
        updatedAt: new Date(),
      });
    }
  } catch (error) {
    console.warn("Visitor log batch flush deferred:", error);
    state.dirty = true;
  } finally {
    state.flushing = false;
  }
}

/**
 * Records a visitor log in memory in O(1) and batches DB persistence every 10s
 * so high concurrency never causes PostgreSQL row-lock pileups.
 */
export async function recordVisitorEntry(entry: VisitorLogEntry): Promise<void> {
  const state = await ensureHydrated();
  state.logs = [entry, ...state.logs.slice(0, MAX_VISITOR_LOGS - 1)];
  state.dirty = true;

  if (!state.flushTimer) {
    state.flushTimer = setTimeout(() => {
      state.flushTimer = null;
      void flushToDatabase();
    }, FLUSH_DEBOUNCE_MS);
    if (typeof state.flushTimer === "object" && "unref" in state.flushTimer) {
      state.flushTimer.unref();
    }
  }
}

export async function getLiveVisitorLogs(): Promise<VisitorLogEntry[]> {
  const state = await ensureHydrated();
  return state.logs;
}

export async function clearVisitorLogs(): Promise<void> {
  const state = getBuffer();
  state.logs = [];
  state.hydrated = true;
  state.dirty = false;
  if (state.flushTimer) {
    clearTimeout(state.flushTimer);
    state.flushTimer = null;
  }

  const existing = await db
    .select({ key: storeSettings.key })
    .from(storeSettings)
    .where(eq(storeSettings.key, "visitor_logs"))
    .limit(1);

  if (existing[0]) {
    await db
      .update(storeSettings)
      .set({ value: [], updatedAt: new Date() })
      .where(eq(storeSettings.key, "visitor_logs"));
  }
}
