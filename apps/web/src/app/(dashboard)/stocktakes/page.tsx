"use client";

import { useState } from "react";
import { trpc } from "@/lib/trpc";
import Link from "next/link";
import { format } from "date-fns";

const STATUS_COLORS: Record<string, string> = {
  DRAFT: "bg-gray-100 text-gray-700",
  IN_PROGRESS: "bg-yellow-100 text-yellow-700",
  COMPLETED: "bg-green-100 text-green-700",
  CANCELLED: "bg-red-100 text-red-700",
};

export default function StocktakesPage() {
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({ warehouseId: "", reference: "", blindCount: false });

  const { data, isLoading, refetch } = trpc.stocktakes.list.useQuery({ page, pageSize: 25 });
  const { data: warehouses } = trpc.warehouses.list.useQuery();
  const createMutation = trpc.stocktakes.create.useMutation({
    onSuccess: () => { setShowCreate(false); void refetch(); },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Stocktakes</h1>
        <button onClick={() => setShowCreate(true)} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
          + New Stocktake
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
        {isLoading ? (
          <div className="flex h-48 items-center justify-center"><div className="h-6 w-6 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" /></div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs font-medium uppercase text-gray-500">
              <tr>
                <th className="px-5 py-3 text-left">Reference</th>
                <th className="px-3 py-3 text-left">Warehouse</th>
                <th className="px-3 py-3 text-left">Status</th>
                <th className="px-3 py-3 text-right">Items</th>
                <th className="px-3 py-3 text-right">Variance</th>
                <th className="px-3 py-3 text-left">Started</th>
                <th className="px-3 py-3 text-left">Completed</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(data?.items ?? []).length === 0 && (
                <tr><td colSpan={7} className="py-10 text-center text-gray-500">No stocktakes found.</td></tr>
              )}
              {(data?.items ?? []).map((st) => (
                <tr key={st.id} className="hover:bg-gray-50">
                  <td className="px-5 py-3">
                    <Link href={`/stocktakes/${st.id}`} className="font-medium text-indigo-600 hover:underline">
                      {st.reference ?? st.id.slice(0, 8)}
                    </Link>
                  </td>
                  <td className="px-3 py-3">{st.warehouse.name}</td>
                  <td className="px-3 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_COLORS[st.status]}`}>{st.status.replace("_", " ")}</span>
                  </td>
                  <td className="px-3 py-3 text-right">{st._count.items}</td>
                  <td className="px-3 py-3 text-right">
                    {st.varianceTotal !== null ? `$${Number(st.varianceTotal).toFixed(2)}` : "—"}
                  </td>
                  <td className="px-3 py-3 text-gray-500">{st.startedAt ? format(new Date(st.startedAt), "MMM d, yyyy") : "—"}</td>
                  <td className="px-3 py-3 text-gray-500">{st.completedAt ? format(new Date(st.completedAt), "MMM d, yyyy") : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h2 className="mb-4 text-lg font-semibold">New Stocktake</h2>
            <form onSubmit={(e) => { e.preventDefault(); createMutation.mutate(createForm); }} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium">Warehouse *</label>
                <select value={createForm.warehouseId} onChange={(e) => setCreateForm((f) => ({ ...f, warehouseId: e.target.value }))} required className="w-full rounded-lg border px-3 py-2 text-sm">
                  <option value="">Select warehouse...</option>
                  {(warehouses ?? []).map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Reference</label>
                <input value={createForm.reference} onChange={(e) => setCreateForm((f) => ({ ...f, reference: e.target.value }))} className="w-full rounded-lg border px-3 py-2 text-sm" placeholder="Optional reference" />
              </div>
              <div className="flex items-center gap-2">
                <input type="checkbox" id="blindCount" checked={createForm.blindCount} onChange={(e) => setCreateForm((f) => ({ ...f, blindCount: e.target.checked }))} />
                <label htmlFor="blindCount" className="text-sm">Blind Count (hide expected quantities)</label>
              </div>
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setShowCreate(false)} className="rounded-lg border px-4 py-2 text-sm">Cancel</button>
                <button type="submit" disabled={createMutation.isPending} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm text-white disabled:opacity-60">
                  {createMutation.isPending ? "Creating..." : "Create Stocktake"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
