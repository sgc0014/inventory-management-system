"use client";

import { use, useState } from "react";
import { trpc } from "@/lib/trpc";
import Link from "next/link";
import { format } from "date-fns";

const STATUS_COLORS: Record<string, string> = {
  DRAFT: "bg-gray-100 text-gray-700",
  SENT: "bg-blue-100 text-blue-700",
  CONFIRMED: "bg-indigo-100 text-indigo-700",
  PARTIAL: "bg-yellow-100 text-yellow-700",
  RECEIVED: "bg-green-100 text-green-700",
  CLOSED: "bg-gray-200 text-gray-500",
  CANCELLED: "bg-red-100 text-red-700",
};

export default function PurchaseOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [showReceiveModal, setShowReceiveModal] = useState(false);
  const [receiveCounts, setReceiveCounts] = useState<Record<string, { qty: string; batchNumber: string; expiryDate: string }>>({});

  const { data: po, isLoading, refetch } = trpc.purchaseOrders.get.useQuery({ id });

  const sendMutation = trpc.purchaseOrders.send.useMutation({ onSuccess: () => void refetch() });
  const confirmMutation = trpc.purchaseOrders.confirm.useMutation({ onSuccess: () => void refetch() });
  const cancelMutation = trpc.purchaseOrders.cancel.useMutation({ onSuccess: () => void refetch() });
  const receiveMutation = trpc.purchaseOrders.receive.useMutation({
    onSuccess: () => { setShowReceiveModal(false); void refetch(); },
  });

  if (isLoading) return <div className="flex h-48 items-center justify-center"><div className="h-6 w-6 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" /></div>;
  if (!po) return <p className="text-gray-500">PO not found.</p>;

  const canSend = po.status === "DRAFT";
  const canConfirm = po.status === "SENT";
  const canReceive = ["CONFIRMED", "PARTIAL", "SENT"].includes(po.status);
  const canCancel = !["RECEIVED", "CLOSED", "CANCELLED"].includes(po.status);

  function handleReceive() {
    const items = po!.items.map((item) => {
      const count = receiveCounts[item.id];
      return {
        itemId: item.id,
        qtyReceived: parseFloat(count?.qty ?? "0") || 0,
        batchNumber: count?.batchNumber || undefined,
        expiryDate: count?.expiryDate ? new Date(count.expiryDate) : undefined,
      };
    }).filter((i) => i.qtyReceived > 0);

    if (items.length === 0) { alert("Enter at least one quantity to receive."); return; }
    receiveMutation.mutate({ id, items });
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Link href="/purchase-orders" className="hover:text-indigo-600">Purchase Orders</Link>
            <span>/</span>
            <span>{po.poNumber}</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold text-gray-900">{po.poNumber}</h1>
          <p className="text-sm text-gray-500">
            {po.supplier.name} → {po.warehouse.name}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-3 py-1 text-sm font-medium ${STATUS_COLORS[po.status]}`}>{po.status}</span>
          {canSend && (
            <button onClick={() => sendMutation.mutate({ id })} disabled={sendMutation.isPending} className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm text-white hover:bg-blue-700 disabled:opacity-60">
              Send to Supplier
            </button>
          )}
          {canConfirm && (
            <button onClick={() => confirmMutation.mutate({ id })} disabled={confirmMutation.isPending} className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm text-white hover:bg-indigo-700 disabled:opacity-60">
              Confirm
            </button>
          )}
          {canReceive && (
            <button onClick={() => setShowReceiveModal(true)} className="rounded-lg bg-green-600 px-3 py-1.5 text-sm text-white hover:bg-green-700">
              Receive Stock
            </button>
          )}
          {canCancel && (
            <button onClick={() => { if (confirm("Cancel this PO?")) cancelMutation.mutate({ id }); }} className="rounded-lg border border-red-300 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50">
              Cancel
            </button>
          )}
        </div>
      </div>

      {/* PO Details */}
      <div className="grid gap-4 rounded-xl border bg-white p-5 shadow-sm sm:grid-cols-3">
        <div>
          <dt className="text-xs font-medium text-gray-400">Supplier</dt>
          <dd className="mt-1 text-sm font-medium text-gray-900">{po.supplier.name}</dd>
          <dd className="text-xs text-gray-500">{po.supplier.email ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-gray-400">Warehouse</dt>
          <dd className="mt-1 text-sm font-medium">{po.warehouse.name}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-gray-400">Expected Date</dt>
          <dd className="mt-1 text-sm">{po.expectedDate ? format(new Date(po.expectedDate), "MMM d, yyyy") : "—"}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-gray-400">Created By</dt>
          <dd className="mt-1 text-sm">{po.createdByUser.name}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-gray-400">Created</dt>
          <dd className="mt-1 text-sm">{format(new Date(po.createdAt), "MMM d, yyyy")}</dd>
        </div>
        {po.sentAt && (
          <div>
            <dt className="text-xs font-medium text-gray-400">Sent</dt>
            <dd className="mt-1 text-sm">{format(new Date(po.sentAt), "MMM d, yyyy")}</dd>
          </div>
        )}
      </div>

      {/* Line Items */}
      <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
        <div className="border-b px-5 py-4">
          <h2 className="font-semibold text-gray-800">Line Items</h2>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-xs font-medium uppercase text-gray-500">
            <tr>
              <th className="px-5 py-3 text-left">Product</th>
              <th className="px-3 py-3 text-right">Qty Ordered</th>
              <th className="px-3 py-3 text-right">Qty Received</th>
              <th className="px-3 py-3 text-left">Progress</th>
              <th className="px-3 py-3 text-right">Unit Cost</th>
              <th className="px-3 py-3 text-right">Subtotal</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {po.items.map((item) => {
              const pct = Number(item.qtyOrdered) > 0
                ? Math.min(100, (Number(item.qtyReceived) / Number(item.qtyOrdered)) * 100)
                : 0;
              return (
                <tr key={item.id} className="hover:bg-gray-50">
                  <td className="px-5 py-3">
                    <p className="font-medium">{item.product.name}</p>
                    <p className="font-mono text-xs text-gray-400">{item.product.sku}</p>
                  </td>
                  <td className="px-3 py-3 text-right">{Number(item.qtyOrdered).toFixed(2)}</td>
                  <td className="px-3 py-3 text-right font-medium text-green-600">{Number(item.qtyReceived).toFixed(2)}</td>
                  <td className="px-3 py-3">
                    <div className="h-2 w-24 rounded-full bg-gray-200">
                      <div className="h-2 rounded-full bg-green-500" style={{ width: `${pct}%` }} />
                    </div>
                    <p className="mt-0.5 text-xs text-gray-400">{pct.toFixed(0)}%</p>
                  </td>
                  <td className="px-3 py-3 text-right">${Number(item.unitCost).toFixed(4)}</td>
                  <td className="px-3 py-3 text-right font-medium">${Number(item.subtotal).toLocaleString()}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot className="bg-gray-50">
            <tr>
              <td colSpan={4} />
              <td className="px-3 py-3 text-right text-xs font-medium text-gray-500">Subtotal</td>
              <td className="px-3 py-3 text-right font-medium">${Number(po.subtotal).toLocaleString()}</td>
            </tr>
            <tr>
              <td colSpan={4} />
              <td className="px-3 py-3 text-right text-xs font-medium text-gray-500">Tax ({(Number(po.taxRate) * 100).toFixed(1)}%)</td>
              <td className="px-3 py-3 text-right">${Number(po.taxAmount).toLocaleString()}</td>
            </tr>
            <tr>
              <td colSpan={4} />
              <td className="px-3 py-3 text-right text-xs font-medium text-gray-500">Shipping</td>
              <td className="px-3 py-3 text-right">${Number(po.shippingCost).toLocaleString()}</td>
            </tr>
            <tr>
              <td colSpan={4} />
              <td className="px-3 py-3 text-right text-sm font-bold">Total</td>
              <td className="px-3 py-3 text-right text-lg font-bold text-indigo-600">${Number(po.total).toLocaleString()}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Receive Modal */}
      {showReceiveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
            <h2 className="mb-4 text-lg font-semibold">Receive Stock</h2>
            <div className="space-y-4">
              {po.items.map((item) => (
                <div key={item.id} className="rounded-lg border p-4">
                  <p className="font-medium">{item.product.name} <span className="font-mono text-xs text-gray-400">{item.product.sku}</span></p>
                  <p className="text-xs text-gray-500">Ordered: {Number(item.qtyOrdered).toFixed(2)} · Received so far: {Number(item.qtyReceived).toFixed(2)}</p>
                  <div className="mt-3 grid grid-cols-3 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-gray-600">Qty to Receive</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={receiveCounts[item.id]?.qty ?? ""}
                        onChange={(e) => setReceiveCounts((c) => ({ ...c, [item.id]: { ...c[item.id]!, qty: e.target.value, batchNumber: c[item.id]?.batchNumber ?? "", expiryDate: c[item.id]?.expiryDate ?? "" } }))}
                        className="w-full rounded border px-2 py-1 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-gray-600">Batch #</label>
                      <input
                        type="text"
                        value={receiveCounts[item.id]?.batchNumber ?? ""}
                        onChange={(e) => setReceiveCounts((c) => ({ ...c, [item.id]: { ...c[item.id]!, batchNumber: e.target.value, qty: c[item.id]?.qty ?? "", expiryDate: c[item.id]?.expiryDate ?? "" } }))}
                        className="w-full rounded border px-2 py-1 text-sm"
                        placeholder="Optional"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-gray-600">Expiry Date</label>
                      <input
                        type="date"
                        value={receiveCounts[item.id]?.expiryDate ?? ""}
                        onChange={(e) => setReceiveCounts((c) => ({ ...c, [item.id]: { ...c[item.id]!, expiryDate: e.target.value, qty: c[item.id]?.qty ?? "", batchNumber: c[item.id]?.batchNumber ?? "" } }))}
                        className="w-full rounded border px-2 py-1 text-sm"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button onClick={() => setShowReceiveModal(false)} className="rounded-lg border px-4 py-2 text-sm">Cancel</button>
              <button onClick={handleReceive} disabled={receiveMutation.isPending} className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-60">
                {receiveMutation.isPending ? "Processing..." : "Confirm Receipt"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
