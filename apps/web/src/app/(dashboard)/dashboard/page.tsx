"use client";

import { trpc } from "@/lib/trpc";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { format } from "date-fns";
import Link from "next/link";

function KPICard({
  title,
  value,
  subtitle,
  color = "indigo",
}: {
  title: string;
  value: string | number;
  subtitle?: string;
  color?: string;
}) {
  return (
    <div className="rounded-xl border bg-white p-5 shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wide text-gray-500">{title}</p>
      <p className={`mt-2 text-3xl font-bold text-${color}-600`}>{value}</p>
      {subtitle && <p className="mt-1 text-xs text-gray-400">{subtitle}</p>}
    </div>
  );
}

export default function DashboardPage() {
  const { data: kpis, isLoading: kpisLoading } = trpc.analytics.getDashboardKPIs.useQuery();
  const { data: trend } = trpc.analytics.getMovementTrend.useQuery({ days: 30 });
  const { data: topProducts } = trpc.analytics.getTopMovingProducts.useQuery({ days: 30 });
  const { data: alerts } = trpc.alerts.list.useQuery({ status: "ACTIVE", pageSize: 5 });
  const { data: recentPOs } = trpc.purchaseOrders.list.useQuery({ pageSize: 5 });

  if (kpisLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
      </div>
    );
  }

  const statusColors: Record<string, string> = {
    DRAFT: "bg-gray-100 text-gray-700",
    SENT: "bg-blue-100 text-blue-700",
    CONFIRMED: "bg-indigo-100 text-indigo-700",
    PARTIAL: "bg-yellow-100 text-yellow-700",
    RECEIVED: "bg-green-100 text-green-700",
    CLOSED: "bg-gray-100 text-gray-500",
    CANCELLED: "bg-red-100 text-red-700",
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-sm text-gray-500">{format(new Date(), "EEEE, MMMM d yyyy")}</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KPICard title="Total SKUs" value={kpis?.totalSKUs ?? 0} />
        <KPICard
          title="On-Hand Value"
          value={`$${(kpis?.totalOnHandValue ?? 0).toLocaleString()}`}
          color="green"
        />
        <KPICard
          title="Low Stock Items"
          value={kpis?.lowStockCount ?? 0}
          color={kpis && kpis.lowStockCount > 0 ? "yellow" : "green"}
        />
        <KPICard
          title="Open POs Value"
          value={`$${(kpis?.openPOsValue ?? 0).toLocaleString()}`}
          subtitle={`${kpis?.openPOsCount ?? 0} orders`}
        />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KPICard title="In Transit" value={kpis?.inTransitTransfers ?? 0} subtitle="transfers" />
        <KPICard
          title="Stockouts"
          value={kpis?.stockouts ?? 0}
          color={kpis && kpis.stockouts > 0 ? "red" : "green"}
        />
        <KPICard
          title="Expiring (30d)"
          value={kpis?.expiringWithin30Days ?? 0}
          color={kpis && kpis.expiringWithin30Days > 0 ? "orange" : "green"}
        />
        <KPICard title="Pending Stocktakes" value={kpis?.pendingApprovals ?? 0} />
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Movement Trend */}
        <div className="rounded-xl border bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-sm font-semibold text-gray-700">Stock Movement Trend (Last 30 days)</h2>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={trend ?? []}>
              <defs>
                <linearGradient id="receives" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="issues" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11 }}
                tickFormatter={(v: string) => format(new Date(v + "T00:00:00"), "MMM d")}
              />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip
                labelFormatter={(l: string) => format(new Date(l + "T00:00:00"), "MMM d, yyyy")}
              />
              <Legend />
              <Area
                type="monotone"
                dataKey="receives"
                stroke="#6366f1"
                fill="url(#receives)"
                name="Receives"
              />
              <Area
                type="monotone"
                dataKey="issues"
                stroke="#f59e0b"
                fill="url(#issues)"
                name="Issues"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Top Moving Products */}
        <div className="rounded-xl border bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-sm font-semibold text-gray-700">Top 10 Fast-Moving Products</h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart
              data={(topProducts ?? []).map((p) => ({
                name: p.product?.sku ?? "",
                count: p.movementCount,
              }))}
              layout="vertical"
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis type="number" tick={{ fontSize: 11 }} />
              <YAxis dataKey="name" type="category" tick={{ fontSize: 11 }} width={70} />
              <Tooltip />
              <Bar dataKey="count" fill="#6366f1" name="Movements" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Alerts + Recent POs */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Active Alerts */}
        <div className="rounded-xl border bg-white shadow-sm">
          <div className="flex items-center justify-between border-b px-5 py-4">
            <h2 className="text-sm font-semibold text-gray-700">Active Alerts</h2>
            <Link href="/alerts" className="text-xs text-indigo-600 hover:underline">
              View all
            </Link>
          </div>
          <ul className="divide-y">
            {(alerts?.items ?? []).length === 0 && (
              <li className="px-5 py-4 text-sm text-gray-500">No active alerts</li>
            )}
            {(alerts?.items ?? []).map((alert) => (
              <li key={alert.id} className="flex items-start gap-3 px-5 py-3">
                <span
                  className={`mt-0.5 inline-block h-2 w-2 shrink-0 rounded-full ${
                    alert.type === "OUT_OF_STOCK"
                      ? "bg-red-500"
                      : alert.type === "LOW_STOCK"
                      ? "bg-yellow-500"
                      : alert.type === "EXPIRY"
                      ? "bg-orange-500"
                      : "bg-blue-500"
                  }`}
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-800">
                    {alert.product?.name ?? "—"}
                  </p>
                  <p className="text-xs text-gray-500">{alert.message ?? alert.type}</p>
                </div>
                <span
                  className={`ml-auto shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                    alert.type === "OUT_OF_STOCK"
                      ? "bg-red-100 text-red-700"
                      : "bg-yellow-100 text-yellow-700"
                  }`}
                >
                  {alert.type.replace(/_/g, " ")}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* Recent Purchase Orders */}
        <div className="rounded-xl border bg-white shadow-sm">
          <div className="flex items-center justify-between border-b px-5 py-4">
            <h2 className="text-sm font-semibold text-gray-700">Recent Purchase Orders</h2>
            <Link href="/purchase-orders" className="text-xs text-indigo-600 hover:underline">
              View all
            </Link>
          </div>
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-5 py-2 text-left text-xs font-medium text-gray-500">PO #</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500">Supplier</th>
                <th className="px-3 py-2 text-right text-xs font-medium text-gray-500">Total</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(recentPOs?.items ?? []).length === 0 && (
                <tr>
                  <td colSpan={4} className="px-5 py-4 text-center text-gray-500">
                    No purchase orders
                  </td>
                </tr>
              )}
              {(recentPOs?.items ?? []).map((po) => (
                <tr key={po.id} className="hover:bg-gray-50">
                  <td className="px-5 py-2">
                    <Link href={`/purchase-orders/${po.id}`} className="text-indigo-600 hover:underline">
                      {po.poNumber}
                    </Link>
                  </td>
                  <td className="px-3 py-2 text-gray-700">{po.supplier.name}</td>
                  <td className="px-3 py-2 text-right font-medium">
                    ${Number(po.total).toLocaleString()}
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        statusColors[po.status] ?? "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {po.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
