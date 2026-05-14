"use client";

import { useState } from "react";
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

export default function PurchaseOrdersPage() {
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<string>("");

  const { data, isLoading } = trpc.purchaseOrders.list.useQuery({
    page,
    pageSize: 25,
    status: statusFilter as any || undefined,
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Purchase Orders</h1>
        <Link href="/purchase-orders/new" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
          + New PO
        </Link>
      </div>

      {/* Filters */}
      <div className="flex gap-3">
        <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="rounded-lg border px-3 py-2 text-sm">
          <option value="">All Statuses</option>
          {["DRAFT", "SENT", "CONFIRMED", "PARTIAL", "RECEIVED", "CLOSED", "CANCELLED"].map((s) => (
            <option key={s} value={s}>{s}</option>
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
                <th className="px-5 py-3 text-left">PO Number</th>
                <th className="px-3 py-3 text-left">Supplier</th>
                <th className="px-3 py-3 text-left">Warehouse</th>
                <th className="px-3 py-3 text-left">Status</th>
                <th className="px-3 py-3 text-right">Total</th>
                <th className="px-3 py-3 text-left">Expected</th>
                <th className="px-3 py-3 text-left">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(data?.items ?? []).length === 0 && (
                <tr><td colSpan={7} className="py-10 text-center text-gray-500">No purchase orders found.</td></tr>
              )}
              {(data?.items ?? []).map((po) => (
                <tr key={po.id} className="hover:bg-gray-50">
                  <td className="px-5 py-3">
                    <Link href={`/purchase-orders/${po.id}`} className="font-medium text-indigo-600 hover:underline">
                      {po.poNumber}
                    </Link>
                  </td>
                  <td className="px-3 py-3">{po.supplier.name}</td>
                  <td className="px-3 py-3 text-gray-600">{po.warehouse.name}</td>
                  <td className="px-3 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_COLORS[po.status] ?? ""}`}>
                      {po.status}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right font-medium">${Number(po.total).toLocaleString()}</td>
                  <td className="px-3 py-3 text-gray-500">
                    {po.expectedDate ? format(new Date(po.expectedDate), "MMM d, yyyy") : "—"}
                  </td>
                  <td className="px-3 py-3 text-gray-500">{format(new Date(po.createdAt), "MMM d, yyyy")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {data && data.totalPages > 1 && (
          <div className="flex items-center justify-between border-t px-5 py-3">
            <p className="text-xs text-gray-500">Page {page} of {data.totalPages}</p>
            <div className="flex gap-2">
              <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded border px-3 py-1 text-xs disabled:opacity-40">Prev</button>
              <button disabled={page >= data.totalPages} onClick={() => setPage((p) => p + 1)} className="rounded border px-3 py-1 text-xs disabled:opacity-40">Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
