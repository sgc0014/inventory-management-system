"use client";

import { use, useState } from "react";
import { trpc } from "@/lib/trpc";
import Link from "next/link";
import { format } from "date-fns";

export default function TransferDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [receiveCounts, setReceiveCounts] = useState<Record<string, string>>({});
  const [showReceiveModal, setShowReceiveModal] = useState(false);

  const { data: transfer, isLoading, refetch } = trpc.transfers.get.useQuery({ id });
  const dispatchMutation = trpc.transfers.dispatch.useMutation({ onSuccess: () => void refetch() });
  const cancelMutation = trpc.transfers.cancel.useMutation({ onSuccess: () => void refetch() });
  const receiveMutation = trpc.transfers.receive.useMutation({
    onSuccess: () => { setShowReceiveModal(false); void refetch(); },
  });

  if (isLoading) return <div className="flex h-48 items-center justify-center"><div className="h-6 w-6 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" /></div>;
  if (!transfer) return <p>Transfer not found.</p>;

  const STATUS_COLORS: Record<string, string> = {
    DRAFT: "bg-gray-100 text-gray-700",
    IN_TRANSIT: "bg-blue-100 text-blue-700",
    RECEIVED: "bg-green-100 text-green-700",
    CANCELLED: "bg-red-100 text-red-700",
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Link href="/transfers" className="hover:text-indigo-600">Transfers</Link>
            <span>/</span>
            <span>{transfer.transferNumber}</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold">{transfer.transferNumber}</h1>
          <p className="text-sm text-gray-500">{transfer.fromWarehouse.name} → {transfer.toWarehouse.name}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className={`rounded-full px-3 py-1 text-sm font-medium ${STATUS_COLORS[transfer.status]}`}>{transfer.status.replace("_", " ")}</span>
          {transfer.status === "DRAFT" && (
            <>
              <button onClick={() => { if (confirm("Dispatch this transfer?")) dispatchMutation.mutate({ id }); }} disabled={dispatchMutation.isPending} className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm text-white hover:bg-blue-700 disabled:opacity-60">
                Dispatch
              </button>
              <button onClick={() => { if (confirm("Cancel?")) cancelMutation.mutate({ id }); }} className="rounded-lg border border-red-300 px-3 py-1.5 text-sm text-red-600">
                Cancel
              </button>
            </>
          )}
          {transfer.status === "IN_TRANSIT" && (
            <button onClick={() => setShowReceiveModal(true)} className="rounded-lg bg-green-600 px-3 py-1.5 text-sm text-white hover:bg-green-700">
              Receive
            </button>
          )}
        </div>
      </div>

      {/* Info */}
      <div className="grid gap-4 rounded-xl border bg-white p-5 shadow-sm sm:grid-cols-3">
        {[
          ["From Warehouse", transfer.fromWarehouse.name],
          ["To Warehouse", transfer.toWarehouse.name],
          ["Expected Date", transfer.expectedDate ? format(new Date(transfer.expectedDate), "MMM d, yyyy") : "—"],
          ["Dispatched At", transfer.dispatchedAt ? format(new Date(transfer.dispatchedAt), "MMM d, yyyy HH:mm") : "—"],
          ["Received At", transfer.receivedAt ? format(new Date(transfer.receivedAt), "MMM d, yyyy HH:mm") : "—"],
          ["Created By", transfer.createdByUser.name],
        ].map(([label, val]) => (
          <div key={String(label)}>
            <dt className="text-xs font-medium text-gray-400">{label}</dt>
            <dd className="mt-1 text-sm text-gray-800">{String(val)}</dd>
          </div>
        ))}
      </div>

      {/* Items */}
      <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
        <div className="border-b px-5 py-4"><h2 className="font-semibold">Items</h2></div>
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-xs font-medium uppercase text-gray-500">
            <tr>
              <th className="px-5 py-3 text-left">Product</th>
              <th className="px-3 py-3 text-right">Requested</th>
              <th className="px-3 py-3 text-right">Sent</th>
              <th className="px-3 py-3 text-right">Received</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {transfer.items.map((item) => (
              <tr key={item.id} className="hover:bg-gray-50">
                <td className="px-5 py-3">
                  <p className="font-medium">{item.product.name}</p>
                  <p className="font-mono text-xs text-gray-400">{item.product.sku}</p>
                </td>
                <td className="px-3 py-3 text-right">{Number(item.qtyRequested).toFixed(2)}</td>
                <td className="px-3 py-3 text-right">{Number(item.qtySent).toFixed(2)}</td>
                <td className="px-3 py-3 text-right text-green-600">{Number(item.qtyReceived).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showReceiveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
            <h2 className="mb-4 text-lg font-semibold">Receive Transfer</h2>
            <div className="space-y-3">
              {transfer.items.map((item) => (
                <div key={item.id} className="rounded-lg border p-3">
                  <p className="font-medium">{item.product.name}</p>
                  <p className="text-xs text-gray-500">Sent: {Number(item.qtySent).toFixed(2)}</p>
                  <div className="mt-2">
                    <label className="mb-1 block text-xs font-medium">Qty Received</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={receiveCounts[item.id] ?? ""}
                      onChange={(e) => setReceiveCounts((c) => ({ ...c, [item.id]: e.target.value }))}
                      placeholder={Number(item.qtySent).toFixed(2)}
                      className="w-full rounded border px-2 py-1 text-sm"
                    />
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-5 flex justify-end gap-3">
              <button onClick={() => setShowReceiveModal(false)} className="rounded-lg border px-4 py-2 text-sm">Cancel</button>
              <button
                onClick={() => {
                  const items = transfer.items.map((item) => ({
                    itemId: item.id,
                    qtyReceived: parseFloat(receiveCounts[item.id] ?? "0") || Number(item.qtySent),
                  })).filter((i) => i.qtyReceived > 0);
                  receiveMutation.mutate({ id, items });
                }}
                disabled={receiveMutation.isPending}
                className="rounded-lg bg-green-600 px-4 py-2 text-sm text-white hover:bg-green-700 disabled:opacity-60"
              >
                {receiveMutation.isPending ? "Processing..." : "Confirm Receipt"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
