"use client";

import { useState } from "react";
import { trpc } from "@/lib/trpc";
import Link from "next/link";
import { format } from "date-fns";

const STATUS_COLORS: Record<string, string> = {
  DRAFT: "bg-gray-100 text-gray-700",
  IN_TRANSIT: "bg-blue-100 text-blue-700",
  RECEIVED: "bg-green-100 text-green-700",
  CANCELLED: "bg-red-100 text-red-700",
};

export default function TransfersPage() {
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");

  const { data, isLoading } = trpc.transfers.list.useQuery({
    page,
    pageSize: 25,
    status: statusFilter as any || undefined,
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Transfers</h1>
      </div>

      <div className="flex gap-3">
        <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="rounded-lg border px-3 py-2 text-sm">
          <option value="">All Statuses</option>
          {["DRAFT", "IN_TRANSIT", "RECEIVED", "CANCELLED"].map((s) => (
            <option key={s} value={s}>{s.replace("_", " ")}</option>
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
                <th className="px-5 py-3 text-left">Transfer #</th>
                <th className="px-3 py-3 text-left">From</th>
                <th className="px-3 py-3 text-left">To</th>
                <th className="px-3 py-3 text-left">Status</th>
                <th className="px-3 py-3 text-right">Items</th>
                <th className="px-3 py-3 text-left">Expected</th>
                <th className="px-3 py-3 text-left">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(data?.items ?? []).length === 0 && (
                <tr><td colSpan={7} className="py-10 text-center text-gray-500">No transfers found.</td></tr>
              )}
              {(data?.items ?? []).map((t) => (
                <tr key={t.id} className="hover:bg-gray-50">
                  <td className="px-5 py-3">
                    <Link href={`/transfers/${t.id}`} className="font-medium text-indigo-600 hover:underline">{t.transferNumber}</Link>
                  </td>
                  <td className="px-3 py-3">{t.fromWarehouse.name}</td>
                  <td className="px-3 py-3">{t.toWarehouse.name}</td>
                  <td className="px-3 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_COLORS[t.status]}`}>{t.status.replace("_", " ")}</span>
                  </td>
                  <td className="px-3 py-3 text-right">{t._count.items}</td>
                  <td className="px-3 py-3 text-gray-500">{t.expectedDate ? format(new Date(t.expectedDate), "MMM d, yyyy") : "—"}</td>
                  <td className="px-3 py-3 text-gray-500">{format(new Date(t.createdAt), "MMM d, yyyy")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
