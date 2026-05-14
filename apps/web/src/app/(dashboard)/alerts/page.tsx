"use client";

import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { format } from "date-fns";

type AlertTab = "ACTIVE" | "SNOOZED" | "RESOLVED";

const TYPE_COLORS: Record<string, string> = {
  LOW_STOCK: "bg-yellow-100 text-yellow-700 border-yellow-200",
  OUT_OF_STOCK: "bg-red-100 text-red-700 border-red-200",
  EXPIRY: "bg-orange-100 text-orange-700 border-orange-200",
  REORDER: "bg-blue-100 text-blue-700 border-blue-200",
  OVERDUE_PO: "bg-purple-100 text-purple-700 border-purple-200",
  OVERDUE_TRANSFER: "bg-indigo-100 text-indigo-700 border-indigo-200",
  PENDING_ADJUSTMENT: "bg-gray-100 text-gray-700 border-gray-200",
};

export default function AlertsPage() {
  const [tab, setTab] = useState<AlertTab>("ACTIVE");
  const [snoozeAlertId, setSnoozeAlertId] = useState<string | null>(null);
  const [snoozeDuration, setSnoozeDuration] = useState(60);

  const { data, isLoading, refetch } = trpc.alerts.list.useQuery({ status: tab, pageSize: 50 });

  const resolveMutation = trpc.alerts.resolve.useMutation({ onSuccess: () => void refetch() });
  const snoozeMutation = trpc.alerts.snooze.useMutation({
    onSuccess: () => { setSnoozeAlertId(null); void refetch(); },
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-gray-900">Alerts</h1>

      {/* Tabs */}
      <div className="flex border-b">
        {(["ACTIVE", "SNOOZED", "RESOLVED"] as AlertTab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`border-b-2 px-4 py-2 text-sm font-medium ${tab === t ? "border-indigo-600 text-indigo-600" : "border-transparent text-gray-500 hover:text-gray-700"}`}
          >
            {t.charAt(0) + t.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="flex h-48 items-center justify-center"><div className="h-6 w-6 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" /></div>
      ) : (
        <div className="space-y-3">
          {(data?.items ?? []).length === 0 && (
            <div className="rounded-xl border bg-white p-10 text-center text-gray-500 shadow-sm">
              {tab === "ACTIVE" ? "No active alerts. All clear!" : `No ${tab.toLowerCase()} alerts.`}
            </div>
          )}
          {(data?.items ?? []).map((alert) => (
            <div key={alert.id} className={`flex items-start gap-4 rounded-xl border p-4 bg-white shadow-sm ${TYPE_COLORS[alert.type]?.split(" ").slice(2).join(" ") ?? ""}`}>
              <div className={`mt-0.5 h-3 w-3 shrink-0 rounded-full ${
                alert.type === "OUT_OF_STOCK" ? "bg-red-500" :
                alert.type === "LOW_STOCK" ? "bg-yellow-500" :
                alert.type === "EXPIRY" ? "bg-orange-500" : "bg-blue-500"
              }`} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className={`rounded-full border px-2 py-0.5 text-xs font-medium ${TYPE_COLORS[alert.type] ?? "bg-gray-100 text-gray-700"}`}>
                    {alert.type.replace(/_/g, " ")}
                  </span>
                  {alert.product && (
                    <span className="text-sm font-semibold text-gray-900">{alert.product.name}</span>
                  )}
                  {alert.warehouse && (
                    <span className="text-xs text-gray-500">@ {alert.warehouse.name}</span>
                  )}
                </div>
                <p className="mt-1 text-sm text-gray-700">{alert.message ?? `${alert.type.replace(/_/g, " ")} alert`}</p>
                <div className="mt-1 flex gap-3 text-xs text-gray-400">
                  <span>Created: {format(new Date(alert.createdAt), "MMM d, yyyy HH:mm")}</span>
                  {alert.snoozedUntil && <span>Snoozed until: {format(new Date(alert.snoozedUntil), "MMM d, yyyy HH:mm")}</span>}
                  {alert.resolvedAt && <span>Resolved: {format(new Date(alert.resolvedAt), "MMM d, yyyy HH:mm")}</span>}
                </div>
              </div>
              {tab === "ACTIVE" && (
                <div className="flex shrink-0 gap-2">
                  <button
                    onClick={() => setSnoozeAlertId(alert.id)}
                    className="rounded border px-3 py-1 text-xs text-gray-600 hover:bg-gray-50"
                  >
                    Snooze
                  </button>
                  <button
                    onClick={() => resolveMutation.mutate({ id: alert.id })}
                    disabled={resolveMutation.isPending}
                    className="rounded border border-green-300 px-3 py-1 text-xs text-green-700 hover:bg-green-50 disabled:opacity-60"
                  >
                    Resolve
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Snooze Modal */}
      {snoozeAlertId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h2 className="mb-4 text-lg font-semibold">Snooze Alert</h2>
            <div className="space-y-3">
              <label className="block text-sm font-medium">Snooze for</label>
              <select
                value={snoozeDuration}
                onChange={(e) => setSnoozeDuration(parseInt(e.target.value))}
                className="w-full rounded-lg border px-3 py-2 text-sm"
              >
                <option value={30}>30 minutes</option>
                <option value={60}>1 hour</option>
                <option value={240}>4 hours</option>
                <option value={1440}>24 hours</option>
                <option value={10080}>1 week</option>
              </select>
            </div>
            <div className="mt-5 flex justify-end gap-3">
              <button onClick={() => setSnoozeAlertId(null)} className="rounded-lg border px-4 py-2 text-sm">Cancel</button>
              <button
                onClick={() => snoozeMutation.mutate({ id: snoozeAlertId, durationMinutes: snoozeDuration })}
                disabled={snoozeMutation.isPending}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm text-white disabled:opacity-60"
              >
                {snoozeMutation.isPending ? "Snoozing..." : "Snooze"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
