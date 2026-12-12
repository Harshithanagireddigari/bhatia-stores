"use client";
import { useEffect, useState } from "react";
import Sidebar from "@/components/admin/Sidebar";
import Header from "@/components/admin/Header";

type Insights = {
  metrics: { customers: number; orders: number; products: number; revenue: string };
  lowStock: { id: string; name: string; stock: number }[];
  topProducts: { name: string; sold: number }[];
};

type Telemetry = {
  status: string;
  uptimeSeconds: number;
  database: { connected: boolean; pingMs: number; poolTotal: number; poolIdle: number; poolWaiting: number };
  cache: { entries: number; hits: number; staleHits: number; misses: number; inflightCoalesced: number; hitRatePercent: number };
  queue: { pending: number; activeWorkers: number; maxConcurrency: number; completed: number; failed: number; retried: number; dropped: number };
  traffic: { totalRecorded: number; serverErrors: number; avgLatencyMs: number; p95LatencyMs: number };
  memory: { rssMb: number; heapUsedMb: number; heapTotalMb: number };
  distributedSync: { redisConfigured: boolean };
};

export default function AdminAnalyticsPage() {
  const [data, setData] = useState<Insights | null>(null);
  const [telemetry, setTelemetry] = useState<Telemetry | null>(null);

  useEffect(() => {
    fetch("/api/admin/insights").then((r) => r.json()).then(setData).catch(() => {});
    const loadTelemetry = () => {
      fetch("/api/admin/monitoring").then((r) => (r.ok ? r.json() : null)).then(setTelemetry).catch(() => {});
    };
    loadTelemetry();
    const timer = setInterval(loadTelemetry, 10000);
    return () => clearInterval(timer);
  }, []);

  const metrics = data?.metrics;

  return (
    <div className="flex min-h-screen bg-gray-50 dark:bg-gray-900">
      <Sidebar />
      <div className="ml-0 md:ml-64 flex-1 pb-20 md:pb-0 min-w-0">
        <Header />
        <main className="p-6 space-y-8">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Analytics &amp; System Monitoring</h1>
            <p className="mt-1 text-sm text-gray-500">Revenue, orders, catalog performance, and live 8-pillar scalability telemetry.</p>
          </div>

          {!metrics ? (
            <p className="text-gray-500">Loading analytics…</p>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Card label="Delivered revenue" value={`₹${Number(metrics.revenue).toLocaleString("en-IN")}`} />
                <Card label="Orders" value={metrics.orders.toString()} />
                <Card label="Customers" value={metrics.customers.toString()} />
                <Card label="Catalog products" value={metrics.products.toString()} />
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <List
                  title="Top-selling products"
                  empty="No completed order items yet."
                  rows={data?.topProducts.map((item) => [item.name, `${item.sold} sold`]) || []}
                />
                <List
                  title="Low-stock products"
                  empty="No products in the catalog."
                  rows={data?.lowStock.map((item) => [item.name, `${item.stock} left`]) || []}
                />
              </div>
            </>
          )}

          {/* Live System Scalability & Performance Monitoring */}
          <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-gray-800 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-4 dark:border-gray-700">
              <div>
                <h2 className="text-lg font-bold text-gray-900 dark:text-white">Live Infrastructure &amp; Performance Monitoring</h2>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Real-time DB query latency, single-flight cache hit ratio, background worker queue, and memory health.
                </p>
              </div>
              {telemetry && (
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${
                    telemetry.status === "healthy"
                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                      : "bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300"
                  }`}
                >
                  {telemetry.status} · {telemetry.database.pingMs}ms DB ping
                </span>
              )}
            </div>

            {telemetry ? (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatBox
                  title="Caching Efficiency"
                  value={`${telemetry.cache.hitRatePercent}% hit rate`}
                  sub={`${telemetry.cache.hits} fresh · ${telemetry.cache.staleHits} stale · ${telemetry.cache.inflightCoalesced} coalesced`}
                />
                <StatBox
                  title="Database Pool"
                  value={`${telemetry.database.poolTotal} conns (${telemetry.database.pingMs}ms)`}
                  sub={`${telemetry.database.poolIdle} idle · ${telemetry.database.poolWaiting} waiting`}
                />
                <StatBox
                  title="Background Queue"
                  value={`${telemetry.queue.pending} queued · ${telemetry.queue.activeWorkers}/${telemetry.queue.maxConcurrency} workers`}
                  sub={`${telemetry.queue.completed} done · ${telemetry.queue.retried} retried · ${telemetry.queue.failed} failed`}
                />
                <StatBox
                  title="API Latency & Memory"
                  value={`Avg ${telemetry.traffic.avgLatencyMs}ms · P95 ${telemetry.traffic.p95LatencyMs}ms`}
                  sub={`RSS ${telemetry.memory.rssMb} MB · Heap ${telemetry.memory.heapUsedMb} MB · Errors ${telemetry.traffic.serverErrors}`}
                />
              </div>
            ) : (
              <p className="text-xs text-gray-500">Connecting to telemetry feed…</p>
            )}
          </section>
        </main>
      </div>
    </div>
  );
}

function Card({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-800">
      <p className="text-sm text-gray-500">{label}</p>
      <p className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">{value}</p>
    </div>
  );
}

function StatBox({ title, value, sub }: { title: string; value: string; sub: string }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-900/60">
      <p className="text-xs font-semibold text-gray-500 dark:text-gray-400">{title}</p>
      <p className="mt-1 text-base font-bold text-gray-900 dark:text-white">{value}</p>
      <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">{sub}</p>
    </div>
  );
}

function List({ title, empty, rows }: { title: string; empty: string; rows: string[][] }) {
  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-gray-800">
      <h2 className="font-semibold text-gray-900 dark:text-white">{title}</h2>
      {rows.length ? (
        <ul className="mt-3 divide-y divide-gray-100 dark:divide-gray-700">
          {rows.map(([name, value]) => (
            <li key={name} className="flex justify-between py-3 text-sm">
              <span className="text-gray-700 dark:text-gray-200">{name}</span>
              <span className="font-semibold text-gray-900 dark:text-white">{value}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-gray-500">{empty}</p>
      )}
    </section>
  );
}
