"use client";

import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { format } from "date-fns";

const MOVEMENT_COLORS: Record<string, string> = {
  RECEIVE: "bg-green-100 text-green-700",
  ISSUE: "bg-red-100 text-red-700",
  TRANSFER_OUT: "bg-orange-100 text-orange-700",
  TRANSFER_IN: "bg-blue-100 text-blue-700",
  ADJUST: "bg-purple-100 text-purple-700",
  DAMAGE: "bg-red-200 text-red-800",
  RETURN: "bg-yellow-100 text-yellow-700",
  COUNT: "bg-gray-100 text-gray-700",
  OPENING: "bg-indigo-100 text-indigo-700",
};

type MovementType = "RECEIVE" | "ISSUE" | "TRANSFER_OUT" | "TRANSFER_IN" | "ADJUST" | "RETURN" | "DAMAGE" | "COUNT" | "OPENING";

export default function StockMovementsPage() {
  const [page, setPage] = useState(1);
  const [typeFilter, setTypeFilter] = useState<MovementType | "">("");
  const [warehouseFilter, setWarehouseFilter] = useState("");
  const [showReceive, setShowReceive] = useState(false);
  const [showIssue, setShowIssue] = useState(false);
  const [receiveForm, setReceiveForm] = useState({ productId: "", warehouseId: "", qty: "", unitCost: "", notes: "" });
  const [issueForm, setIssueForm] = useState({ productId: "", warehouseId: "", qty: "", notes: "" });

  const { data, isLoading, refetch } = trpc.stock.getMovements.useQuery({
    page,
    pageSize: 25,
    type: typeFilter || undefined,
    warehouseId: warehouseFilter || undefined,
  });

  const { data: warehouses } = trpc.warehouses.list.useQuery();
  const { data: products } = trpc.products.list.useQuery({ pageSize: 100 });

  const receiveMutation = trpc.stock.receive.useMutation({
    onSuccess: () => { setShowReceive(false); void refetch(); setReceiveForm({ productId: "", warehouseId: "", qty: "", unitCost: "", notes: "" }); },
  });
  const issueMutation = trpc.stock.issue.useMutation({
    onSuccess: () => { setShowIssue(false); void refetch(); setIssueForm({ productId: "", warehouseId: "", qty: "", notes: "" }); },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Stock Movements</h1>
        <div className="flex gap-2">
          <button onClick={() => setShowReceive(true)} className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700">
            + Receive
          </button>
          <button onClick={() => setShowIssue(true)} className="rounded-lg bg-orange-500 px-4 py-2 text-sm font-medium text-white hover:bg-orange-600">
            - Issue
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <select value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value as MovementType | ""); setPage(1); }} className="rounded-lg border px-3 py-2 text-sm">
          <option value="">All Types</option>
          {["RECEIVE", "ISSUE", "TRANSFER_OUT", "TRANSFER_IN", "ADJUST", "RETURN", "DAMAGE", "COUNT", "OPENING"].map((t) => (
            <option key={t} value={t}>{t.replace("_", " ")}</option>
          ))}
        </select>
        <select value={warehouseFilter} onChange={(e) => { setWarehouseFilter(e.target.value); setPage(1); }} className="rounded-lg border px-3 py-2 text-sm">
          <option value="">All Warehouses</option>
          {(warehouses ?? []).map((w) => (
            <option key={w.id} value={w.id}>{w.name}</option>
          ))}
        </select>
      </div>

      <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
        {isLoading ? (
          <div className="flex h-48 items-center justify-center"><div className="h-6 w-6 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" /></div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs font-medium uppercase text-gray-500">
              <tr>
                <th className="px-5 py-3 text-left">Date</th>
                <th className="px-3 py-3 text-left">Type</th>
                <th className="px-3 py-3 text-left">Product</th>
                <th className="px-3 py-3 text-left">Warehouse</th>
                <th className="px-3 py-3 text-right">Qty</th>
                <th className="px-3 py-3 text-right">Unit Cost</th>
                <th className="px-3 py-3 text-right">Total</th>
                <th className="px-3 py-3 text-left">By</th>
                <th className="px-3 py-3 text-left">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(data?.items ?? []).length === 0 && (
                <tr><td colSpan={9} className="py-10 text-center text-gray-500">No movements found.</td></tr>
              )}
              {(data?.items ?? []).map((m) => (
                <tr key={m.id} className="hover:bg-gray-50">
                  <td className="px-5 py-2 text-xs text-gray-500 whitespace-nowrap">
                    {format(new Date(m.createdAt), "MMM d, yyyy HH:mm")}
                  </td>
                  <td className="px-3 py-2">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${MOVEMENT_COLORS[m.type] ?? "bg-gray-100"}`}>
                      {m.type.replace("_", " ")}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <p className="font-medium">{m.product.name}</p>
                    <p className="font-mono text-xs text-gray-400">{m.product.sku}</p>
                  </td>
                  <td className="px-3 py-2 text-gray-600">{m.warehouse.name}</td>
                  <td className="px-3 py-2 text-right font-medium">{Number(m.qty).toFixed(2)}</td>
                  <td className="px-3 py-2 text-right">${Number(m.unitCost).toFixed(4)}</td>
                  <td className="px-3 py-2 text-right">${Number(m.totalCost).toFixed(2)}</td>
                  <td className="px-3 py-2 text-gray-500">{m.user.name}</td>
                  <td className="px-3 py-2 text-xs text-gray-400">{m.notes ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {data && data.totalPages > 1 && (
          <div className="flex items-center justify-between border-t px-5 py-3">
            <p className="text-xs text-gray-500">Page {page} of {data.totalPages} · {data.total} total</p>
            <div className="flex gap-2">
              <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded border px-3 py-1 text-xs disabled:opacity-40">Prev</button>
              <button disabled={page >= data.totalPages} onClick={() => setPage((p) => p + 1)} className="rounded border px-3 py-1 text-xs disabled:opacity-40">Next</button>
            </div>
          </div>
        )}
      </div>

      {/* Receive Modal */}
      {showReceive && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h2 className="mb-4 text-lg font-semibold">Receive Stock</h2>
            <form onSubmit={(e) => { e.preventDefault(); receiveMutation.mutate({ productId: receiveForm.productId, warehouseId: receiveForm.warehouseId, qty: parseFloat(receiveForm.qty), unitCost: parseFloat(receiveForm.unitCost) || 0, notes: receiveForm.notes || undefined }); }} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium">Product *</label>
                <select value={receiveForm.productId} onChange={(e) => setReceiveForm((f) => ({ ...f, productId: e.target.value }))} required className="w-full rounded-lg border px-3 py-2 text-sm">
                  <option value="">Select product...</option>
                  {(products?.items ?? []).map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Warehouse *</label>
                <select value={receiveForm.warehouseId} onChange={(e) => setReceiveForm((f) => ({ ...f, warehouseId: e.target.value }))} required className="w-full rounded-lg border px-3 py-2 text-sm">
                  <option value="">Select warehouse...</option>
                  {(warehouses ?? []).map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-sm font-medium">Quantity *</label>
                  <input type="number" step="0.01" min="0.01" value={receiveForm.qty} onChange={(e) => setReceiveForm((f) => ({ ...f, qty: e.target.value }))} required className="w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium">Unit Cost</label>
                  <input type="number" step="0.0001" min="0" value={receiveForm.unitCost} onChange={(e) => setReceiveForm((f) => ({ ...f, unitCost: e.target.value }))} className="w-full rounded-lg border px-3 py-2 text-sm" />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Notes</label>
                <input value={receiveForm.notes} onChange={(e) => setReceiveForm((f) => ({ ...f, notes: e.target.value }))} className="w-full rounded-lg border px-3 py-2 text-sm" />
              </div>
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setShowReceive(false)} className="rounded-lg border px-4 py-2 text-sm">Cancel</button>
                <button type="submit" disabled={receiveMutation.isPending} className="rounded-lg bg-green-600 px-4 py-2 text-sm text-white disabled:opacity-60">
                  {receiveMutation.isPending ? "Processing..." : "Receive"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Issue Modal */}
      {showIssue && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h2 className="mb-4 text-lg font-semibold">Issue Stock</h2>
            <form onSubmit={(e) => { e.preventDefault(); issueMutation.mutate({ productId: issueForm.productId, warehouseId: issueForm.warehouseId, qty: parseFloat(issueForm.qty), notes: issueForm.notes || undefined }); }} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium">Product *</label>
                <select value={issueForm.productId} onChange={(e) => setIssueForm((f) => ({ ...f, productId: e.target.value }))} required className="w-full rounded-lg border px-3 py-2 text-sm">
                  <option value="">Select product...</option>
                  {(products?.items ?? []).map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Warehouse *</label>
                <select value={issueForm.warehouseId} onChange={(e) => setIssueForm((f) => ({ ...f, warehouseId: e.target.value }))} required className="w-full rounded-lg border px-3 py-2 text-sm">
                  <option value="">Select warehouse...</option>
                  {(warehouses ?? []).map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Quantity *</label>
                <input type="number" step="0.01" min="0.01" value={issueForm.qty} onChange={(e) => setIssueForm((f) => ({ ...f, qty: e.target.value }))} required className="w-full rounded-lg border px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Notes</label>
                <input value={issueForm.notes} onChange={(e) => setIssueForm((f) => ({ ...f, notes: e.target.value }))} className="w-full rounded-lg border px-3 py-2 text-sm" />
              </div>
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setShowIssue(false)} className="rounded-lg border px-4 py-2 text-sm">Cancel</button>
                <button type="submit" disabled={issueMutation.isPending} className="rounded-lg bg-orange-500 px-4 py-2 text-sm text-white disabled:opacity-60">
                  {issueMutation.isPending ? "Processing..." : "Issue"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
