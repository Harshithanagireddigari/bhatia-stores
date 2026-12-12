type QueuedTask = {
  id: string;
  name: string;
  run: () => Promise<void>;
  attempts: number;
  maxRetries: number;
  enqueuedAt: number;
};

type QueueMetrics = {
  enqueued: number;
  completed: number;
  failed: number;
  dropped: number;
  retried: number;
};

type GlobalQueueState = {
  queue: QueuedTask[];
  activeWorkers: number;
  metrics: QueueMetrics;
  recentFailures: Array<{ name: string; error: string; at: string }>;
};

const MAX_QUEUE_SIZE = 2000;
const MAX_CONCURRENCY = 8;

const globalQueue = globalThis as typeof globalThis & {
  __bhatiaTaskQueue?: GlobalQueueState;
};

function getQueueState(): GlobalQueueState {
  if (!globalQueue.__bhatiaTaskQueue) {
    globalQueue.__bhatiaTaskQueue = {
      queue: [],
      activeWorkers: 0,
      metrics: { enqueued: 0, completed: 0, failed: 0, dropped: 0, retried: 0 },
      recentFailures: [],
    };
  }
  return globalQueue.__bhatiaTaskQueue;
}

function drainQueue(): void {
  const state = getQueueState();

  while (state.activeWorkers < MAX_CONCURRENCY && state.queue.length > 0) {
    const task = state.queue.shift();
    if (!task) break;

    state.activeWorkers += 1;
    task.attempts += 1;

    task
      .run()
      .then(() => {
        state.metrics.completed += 1;
      })
      .catch((error) => {
        const message = error instanceof Error ? error.message : String(error);
        if (task.attempts <= task.maxRetries) {
          state.metrics.retried += 1;
          const backoffMs = Math.min(2000, 200 * Math.pow(2, task.attempts - 1));
          const timer = setTimeout(() => {
            if (state.queue.length < MAX_QUEUE_SIZE) {
              state.queue.push(task);
              drainQueue();
            } else {
              state.metrics.dropped += 1;
            }
          }, backoffMs);
          if (typeof timer === "object" && "unref" in timer) timer.unref();
        } else {
          state.metrics.failed += 1;
          state.recentFailures = [
            { name: task.name, error: message.slice(0, 180), at: new Date().toISOString() },
            ...state.recentFailures.slice(0, 9),
          ];
          console.error(`[TaskQueue] Job "${task.name}" failed after ${task.attempts} attempts:`, error);
        }
      })
      .finally(() => {
        state.activeWorkers = Math.max(0, state.activeWorkers - 1);
        drainQueue();
      });
  }
}

/**
 * Enqueues non-blocking background work (emails, SMS/WhatsApp, alerts, webhooks)
 * with bounded worker concurrency and automatic exponential-backoff retries.
 */
export function enqueueBackgroundTask(
  name: string,
  run: () => Promise<void>,
  options: { maxRetries?: number } = {}
): boolean {
  const state = getQueueState();
  if (state.queue.length >= MAX_QUEUE_SIZE) {
    state.metrics.dropped += 1;
    console.warn(`[TaskQueue] Queue full (${MAX_QUEUE_SIZE}); dropping task "${name}"`);
    return false;
  }

  state.metrics.enqueued += 1;
  state.queue.push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name,
    run,
    attempts: 0,
    maxRetries: options.maxRetries ?? 2,
    enqueuedAt: Date.now(),
  });

  drainQueue();
  return true;
}

export function getQueueStats() {
  const state = getQueueState();
  return {
    pending: state.queue.length,
    activeWorkers: state.activeWorkers,
    maxConcurrency: MAX_CONCURRENCY,
    maxQueueSize: MAX_QUEUE_SIZE,
    ...state.metrics,
    recentFailures: state.recentFailures,
  };
}
