type CacheEntry<T> = {
  value: T;
  freshUntil: number;
  staleUntil: number;
};

type CacheMetrics = {
  hits: number;
  staleHits: number;
  misses: number;
  inflightCoalesced: number;
};

type GlobalCacheStore = {
  entries: Map<string, CacheEntry<unknown>>;
  inflight: Map<string, Promise<unknown>>;
  metrics: CacheMetrics;
};

const MAX_CACHE_ENTRIES = 500;

const globalStore = globalThis as typeof globalThis & {
  __bhatiaServerCache?: GlobalCacheStore;
};

function getStore(): GlobalCacheStore {
  if (!globalStore.__bhatiaServerCache) {
    globalStore.__bhatiaServerCache = {
      entries: new Map(),
      inflight: new Map(),
      metrics: { hits: 0, staleHits: 0, misses: 0, inflightCoalesced: 0 },
    };
  }
  return globalStore.__bhatiaServerCache;
}

/**
 * Single-flight + Stale-While-Revalidate in-memory server cache.
 * Prevents database connection exhaustion when thousands of users hit the same read endpoint simultaneously.
 */
export async function cachedFetch<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>,
  staleWindowMs: number = ttlMs * 4
): Promise<T> {
  const store = getStore();
  const now = Date.now();
  const existing = store.entries.get(key) as CacheEntry<T> | undefined;

  if (existing && existing.freshUntil > now) {
    store.metrics.hits += 1;
    return existing.value;
  }

  const runLoader = (): Promise<T> => {
    const active = store.inflight.get(key) as Promise<T> | undefined;
    if (active) {
      store.metrics.inflightCoalesced += 1;
      return active;
    }

    const promise = loader()
      .then((value) => {
        if (store.entries.size >= MAX_CACHE_ENTRIES) {
          const oldestKey = store.entries.keys().next().value;
          if (oldestKey !== undefined) store.entries.delete(oldestKey);
        }
        const completedAt = Date.now();
        store.entries.set(key, {
          value,
          freshUntil: completedAt + ttlMs,
          staleUntil: completedAt + ttlMs + staleWindowMs,
        });
        return value;
      })
      .finally(() => {
        store.inflight.delete(key);
      });

    store.inflight.set(key, promise);
    return promise;
  };

  if (existing && existing.staleUntil > now) {
    store.metrics.staleHits += 1;
    // Serve stale value immediately while refreshing once in the background
    void runLoader().catch(() => {});
    return existing.value;
  }

  store.metrics.misses += 1;
  return runLoader();
}

export function invalidateCache(prefixOrKey: string): void {
  const store = getStore();
  for (const key of store.entries.keys()) {
    if (key === prefixOrKey || key.startsWith(prefixOrKey)) {
      store.entries.delete(key);
    }
  }
}

export function getCacheStats() {
  const store = getStore();
  const { hits, staleHits, misses, inflightCoalesced } = store.metrics;
  const total = hits + staleHits + misses;
  const hitRatePercent = total > 0 ? Math.round(((hits + staleHits) / total) * 1000) / 10 : 100;
  return {
    entries: store.entries.size,
    inflight: store.inflight.size,
    hits,
    staleHits,
    misses,
    inflightCoalesced,
    hitRatePercent,
  };
}
