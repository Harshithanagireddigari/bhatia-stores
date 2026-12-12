"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import Sidebar from "@/components/admin/Sidebar";
import Header from "@/components/admin/Header";
import { toast } from "sonner";
import {
  Eye,
  Package,
  Globe,
  Users,
  Monitor,
  Search,
  RefreshCw,
  Trash2,
  Ban,
  ShieldAlert,
  ExternalLink,
  Pause,
  Play,
  Sparkles,
  FileText,
} from "lucide-react";
import type { VisitorLogEntry } from "@/app/api/track-visit/route";

type TopPage = {
  path: string;
  pageTitle: string;
  count: number;
  lastVisited: string;
};

type TopProduct = {
  productId: string;
  productName: string;
  productCategory: string | null;
  productImage: string | null;
  productPrice: string | null;
  count: number;
  lastVisited: string;
};

type VisitorSummary = {
  totalVisits: number;
  productViews: number;
  uniqueVisitors: number;
  topPages: TopPage[];
  topProducts: TopProduct[];
};

export default function AdminVisitorsPage() {
  const [visitors, setVisitors] = useState<VisitorLogEntry[]>([]);
  const [restrictedUsers, setRestrictedUsers] = useState<string[]>([]);
  const [summary, setSummary] = useState<VisitorSummary>({
    totalVisits: 0,
    productViews: 0,
    uniqueVisitors: 0,
    topPages: [],
    topProducts: [],
  });
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [search, setSearch] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "products" | "pages">("all");
  const [clearing, setClearing] = useState(false);
  const [updatingIp, setUpdatingIp] = useState<string | null>(null);

  const loadVisitors = useCallback(async (silent = false) => {
    try {
      const res = await fetch("/api/admin/visitors", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.visitors)) setVisitors(data.visitors);
      if (Array.isArray(data.restrictedUsers)) setRestrictedUsers(data.restrictedUsers);
      if (data.summary) setSummary(data.summary);
    } catch (err) {
      console.error("Failed to fetch visitor logs:", err);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadVisitors();
  }, [loadVisitors]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(() => {
      void loadVisitors(true);
    }, 5000);
    return () => clearInterval(timer);
  }, [autoRefresh, loadVisitors]);

  async function clearLogs() {
    if (!window.confirm("Clear all recorded visitor page & product logs?")) return;
    setClearing(true);
    try {
      const res = await fetch("/api/admin/visitors", { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to clear logs");
      toast.success("Visitor logs cleared.");
      await loadVisitors(true);
    } catch {
      toast.error("Could not clear visitor logs.");
    } finally {
      setClearing(false);
    }
  }

  async function toggleIpRestriction(ip: string, shouldRestrict: boolean) {
    const label = shouldRestrict ? `block IP ${ip}` : `unblock IP ${ip}`;
    if (!window.confirm(`Are you sure you want to ${label}?`)) return;
    setUpdatingIp(ip);
    try {
      const res = await fetch("/api/admin/customers/restrict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: ip, restricted: shouldRestrict }),
      });
      if (!res.ok) throw new Error("Failed to update restriction");
      toast.success(shouldRestrict ? `IP ${ip} blocked.` : `IP ${ip} unblocked.`);
      await loadVisitors(true);
    } catch {
      toast.error("Could not update IP restriction.");
    } finally {
      setUpdatingIp(null);
    }
  }

  function isIpRestricted(ip: string, email: string | null) {
    const normalized = restrictedUsers.map((x) => x.toLowerCase().trim());
    return (
      normalized.includes(ip.toLowerCase().trim()) ||
      (email ? normalized.includes(email.toLowerCase().trim()) : false)
    );
  }

  function formatTimeAgo(dateString: string) {
    try {
      const diffSec = Math.floor((Date.now() - new Date(dateString).getTime()) / 1000);
      if (diffSec < 10) return "Just now";
      if (diffSec < 60) return `${diffSec}s ago`;
      const diffMin = Math.floor(diffSec / 60);
      if (diffMin < 60) return `${diffMin}m ago`;
      const diffHrs = Math.floor(diffMin / 60);
      if (diffHrs < 24) return `${diffHrs}h ago`;
      return new Date(dateString).toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "Recently";
    }
  }

  const filteredVisitors = visitors.filter((v) => {
    if (filterMode === "products" && !v.productId) return false;
    if (filterMode === "pages" && v.productId) return false;

    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      v.ip.toLowerCase().includes(q) ||
      v.path.toLowerCase().includes(q) ||
      (v.pageTitle || "").toLowerCase().includes(q) ||
      v.userName.toLowerCase().includes(q) ||
      (v.userEmail || "").toLowerCase().includes(q) ||
      (v.productName || "").toLowerCase().includes(q) ||
      (v.productCategory || "").toLowerCase().includes(q) ||
      v.device.toLowerCase().includes(q)
    );
  });

  const topProduct = summary.topProducts[0];

  return (
    <div className="flex min-h-screen bg-gray-50 dark:bg-gray-900 font-sans">
      <Sidebar />
      <div className="ml-0 md:ml-64 flex-1 pb-20 md:pb-0 min-w-0">
        <Header />

        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
          {/* Header Banner */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/40 mb-2">
                <span className={`h-2 w-2 rounded-full ${autoRefresh ? "bg-emerald-500 animate-pulse" : "bg-gray-400"}`} />
                {autoRefresh ? "Real-Time Tracking Active (5s refresh)" : "Live Refresh Paused"}
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">
                Live Visitors &amp; Product Views
              </h1>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                See exactly which store pages and products every visitor is viewing in real time.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setAutoRefresh((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-xs font-semibold text-gray-700 shadow-sm hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200"
              >
                {autoRefresh ? <Pause size={13} /> : <Play size={13} />}
                <span>{autoRefresh ? "Pause Live" : "Resume Live"}</span>
              </button>

              <button
                onClick={() => void loadVisitors(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-xs font-semibold text-gray-700 shadow-sm hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200"
              >
                <RefreshCw size={13} />
                <span>Refresh</span>
              </button>

              {visitors.length > 0 && (
                <button
                  onClick={clearLogs}
                  disabled={clearing}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/40 dark:bg-red-950/40 dark:text-red-300"
                >
                  <Trash2 size={13} />
                  <span>{clearing ? "Clearing..." : "Clear Logs"}</span>
                </button>
              )}
            </div>
          </div>

          {/* KPI Summary Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-800">
              <div className="flex items-center justify-between text-xs font-semibold text-gray-500 dark:text-gray-400">
                <span>Total Page Visits</span>
                <Globe size={16} className="text-indigo-500" />
              </div>
              <p className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">
                {summary.totalVisits}
              </p>
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-800">
              <div className="flex items-center justify-between text-xs font-semibold text-gray-500 dark:text-gray-400">
                <span>Product Views</span>
                <Package size={16} className="text-amber-500" />
              </div>
              <p className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">
                {summary.productViews}
              </p>
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-800">
              <div className="flex items-center justify-between text-xs font-semibold text-gray-500 dark:text-gray-400">
                <span>Unique Visitors</span>
                <Users size={16} className="text-emerald-500" />
              </div>
              <p className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">
                {summary.uniqueVisitors}
              </p>
            </div>

            <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-800">
              <div className="flex items-center justify-between text-xs font-semibold text-gray-500 dark:text-gray-400">
                <span>Top Viewed Product</span>
                <Sparkles size={16} className="text-rose-500" />
              </div>
              <p className="mt-2 text-sm font-bold text-gray-900 dark:text-white truncate">
                {topProduct ? topProduct.productName : "No product views yet"}
              </p>
              {topProduct && (
                <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                  {topProduct.count} view{topProduct.count === 1 ? "" : "s"}
                </p>
              )}
            </div>
          </div>

          {/* Most Visited Pages & Most Visited Products */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Top Pages */}
            <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-800">
              <div className="flex items-center gap-2 mb-4">
                <FileText size={18} className="text-indigo-500" />
                <h2 className="font-bold text-base text-gray-900 dark:text-white">
                  Most Visited Pages
                </h2>
              </div>
              {summary.topPages.length > 0 ? (
                <ul className="divide-y divide-gray-100 dark:divide-gray-700">
                  {summary.topPages.slice(0, 6).map((page) => (
                    <li key={page.path} className="flex items-center justify-between gap-3 py-3 text-xs">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-gray-900 dark:text-white truncate">
                          {page.pageTitle}
                        </p>
                        <p className="font-mono text-[11px] text-gray-500 dark:text-gray-400 truncate">
                          {page.path}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-indigo-50 px-2.5 py-1 font-bold text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
                        {page.count} {page.count === 1 ? "visit" : "visits"}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-gray-500 dark:text-gray-400 py-6 text-center">
                  No page visits recorded yet.
                </p>
              )}
            </section>

            {/* Top Products */}
            <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-800">
              <div className="flex items-center gap-2 mb-4">
                <Eye size={18} className="text-amber-500" />
                <h2 className="font-bold text-base text-gray-900 dark:text-white">
                  Most Visited Products
                </h2>
              </div>
              {summary.topProducts.length > 0 ? (
                <ul className="divide-y divide-gray-100 dark:divide-gray-700">
                  {summary.topProducts.slice(0, 6).map((prod) => (
                    <li key={prod.productId} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        {prod.productImage ? (
                          <img
                            src={prod.productImage}
                            alt={prod.productName}
                            className="h-10 w-10 rounded-lg object-cover border border-gray-200 dark:border-gray-700 shrink-0"
                          />
                        ) : (
                          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-950/40 shrink-0">
                            <Package size={16} />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/product/${prod.productId}`}
                            target="_blank"
                            className="font-semibold text-gray-900 dark:text-white hover:underline truncate block"
                          >
                            {prod.productName}
                          </Link>
                          <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                            {prod.productCategory || "Product"}
                            {prod.productPrice ? ` • ₹${Number(prod.productPrice).toLocaleString("en-IN")}` : ""}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-1 font-bold text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
                        {prod.count} {prod.count === 1 ? "view" : "views"}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-gray-500 dark:text-gray-400 py-6 text-center">
                  No product views recorded yet. Product visits appear when visitors open product pages or quick views.
                </p>
              )}
            </section>
          </div>

          {/* Search & Filter Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="inline-flex rounded-xl border border-gray-200 bg-white p-1 dark:border-gray-800 dark:bg-gray-800">
              {(
                [
                  ["all", `All Visits (${visitors.length})`],
                  ["products", `Product Views (${summary.productViews})`],
                  ["pages", `General Pages (${Math.max(0, visitors.length - summary.productViews)})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setFilterMode(key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    filterMode === key
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-80">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search visitor, IP, page, or product..."
                className="w-full rounded-xl border border-gray-200 bg-white pl-9 pr-4 py-2 text-xs text-gray-900 outline-none focus:border-indigo-500 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
              />
            </div>
          </div>

          {/* Live Visitor Feed Table */}
          <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50/80 border-b border-gray-200 text-gray-500 dark:bg-gray-900/60 dark:border-gray-700 dark:text-gray-400 uppercase tracking-wider font-semibold">
                <tr>
                  <th className="px-5 py-3.5">Visitor</th>
                  <th className="px-5 py-3.5">Page Visiting</th>
                  <th className="px-5 py-3.5">Product Visiting</th>
                  <th className="px-5 py-3.5">Device</th>
                  <th className="px-5 py-3.5">IP Address</th>
                  <th className="px-5 py-3.5">Time</th>
                  <th className="px-5 py-3.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="p-10 text-center text-gray-500">
                      Loading live visitor activity...
                    </td>
                  </tr>
                ) : filteredVisitors.length > 0 ? (
                  filteredVisitors.map((v) => {
                    const blocked = isIpRestricted(v.ip, v.userEmail);
                    return (
                      <tr key={v.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-700/40 transition">
                        <td className="px-5 py-3.5">
                          <p className="font-bold text-gray-900 dark:text-white">{v.userName}</p>
                          <p className="text-[11px] text-gray-500 dark:text-gray-400">
                            {v.userEmail || "Anonymous Guest"}
                          </p>
                        </td>

                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-gray-900 dark:text-white">
                            {v.pageTitle || "Store Page"}
                          </p>
                          <Link
                            href={v.path}
                            target="_blank"
                            className="inline-flex items-center gap-1 font-mono text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline mt-0.5"
                          >
                            <span>{v.path}</span>
                            <ExternalLink size={10} />
                          </Link>
                        </td>

                        <td className="px-5 py-3.5">
                          {v.productId && v.productName ? (
                            <div className="flex items-center gap-2.5 min-w-[200px]">
                              {v.productImage && (
                                <img
                                  src={v.productImage}
                                  alt={v.productName}
                                  className="h-9 w-9 rounded-lg object-cover border border-gray-200 dark:border-gray-700 shrink-0"
                                />
                              )}
                              <div className="min-w-0">
                                <Link
                                  href={`/product/${v.productId}`}
                                  target="_blank"
                                  className="font-semibold text-gray-900 dark:text-white hover:underline block truncate max-w-[220px]"
                                >
                                  {v.productName}
                                </Link>
                                <div className="flex items-center gap-1.5 text-[10px] text-gray-500 dark:text-gray-400">
                                  {v.productCategory && <span>{v.productCategory}</span>}
                                  {v.productPrice && (
                                    <span>• ₹{Number(v.productPrice).toLocaleString("en-IN")}</span>
                                  )}
                                  {v.viewType === "quick_view" && (
                                    <span className="rounded bg-amber-100 px-1.5 py-0.2 font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                      Quick View
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          ) : (
                            <span className="text-gray-400 dark:text-gray-500">—</span>
                          )}
                        </td>

                        <td className="px-5 py-3.5 text-gray-600 dark:text-gray-300">
                          <span className="inline-flex items-center gap-1.5">
                            <Monitor size={13} className="text-gray-400" />
                            <span>{v.device}</span>
                          </span>
                        </td>

                        <td className="px-5 py-3.5 font-mono text-gray-700 dark:text-gray-300">
                          {v.ip}
                        </td>

                        <td className="px-5 py-3.5 text-gray-500 dark:text-gray-400 whitespace-nowrap">
                          {formatTimeAgo(v.timestamp)}
                        </td>

                        <td className="px-5 py-3.5">
                          {blocked ? (
                            <div className="flex items-center gap-2">
                              <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700 dark:bg-red-950/60 dark:text-red-300">
                                <ShieldAlert size={11} /> Blocked
                              </span>
                              <button
                                onClick={() => void toggleIpRestriction(v.ip, false)}
                                disabled={updatingIp === v.ip}
                                className="rounded-lg border border-gray-300 bg-white px-2 py-1 text-[11px] font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200"
                              >
                                Unblock
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => void toggleIpRestriction(v.ip, true)}
                              disabled={updatingIp === v.ip}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/40 dark:bg-red-950/40 dark:text-red-300"
                            >
                              <Ban size={11} />
                              <span>Block IP</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={7} className="p-12 text-center text-gray-500">
                      <Globe size={28} className="mx-auto mb-2 text-gray-400" />
                      <p className="font-semibold text-gray-800 dark:text-gray-200">
                        No matching visitor activity yet.
                      </p>
                      <p className="text-xs text-gray-400 mt-1">
                        Every page view and product visit across your storefront appears here automatically.
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </main>
      </div>
    </div>
  );
}
