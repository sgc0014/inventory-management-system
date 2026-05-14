"use client";

import { trpc } from "@/lib/trpc";
import Link from "next/link";
import { useState } from "react";

export default function WarehousesPage() {
  const { data: warehouses, isLoading, refetch } = trpc.warehouses.list.useQuery();
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: "", code: "", type: "MAIN" as const });

  const createMutation = trpc.warehouses.create.useMutation({
    onSuccess: () => { setShowCreate(false); void refetch(); setForm({ name: "", code: "", type: "MAIN" }); },
  });

  if (isLoading) {
    return <div className="flex h-48 items-center justify-center"><div className="h-6 w-6 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" /></div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Warehouses</h1>
        <button
          onClick={() => setShowCreate(true)}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          + Add Warehouse
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(warehouses ?? []).map((w) => (
          <Link key={w.id} href={`/warehouses/${w.id}`} className="block rounded-xl border bg-white p-5 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-semibold text-gray-900">{w.name}</h2>
                <p className="font-mono text-xs text-gray-500">{w.code}</p>
              </div>
              <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs text-indigo-700">{w.type}</span>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 border-t pt-4">
              <div>
                <p className="text-xs text-gray-400">SKUs</p>
                <p className="mt-0.5 text-lg font-bold text-gray-900">{w.totalSKUs}</p>
              </div>
              <div>
                <p className="text-xs text-gray-400">Locations</p>
                <p className="mt-0.5 text-lg font-bold text-gray-900">{w.locationCount}</p>
              </div>
              <div>
                <p className="text-xs text-gray-400">On Hand</p>
                <p className="mt-0.5 text-lg font-bold text-gray-900">{w.totalOnHand.toFixed(0)}</p>
              </div>
            </div>
            {!w.isActive && (
              <p className="mt-2 text-xs text-red-500">Inactive</p>
            )}
          </Link>
        ))}
        {(warehouses ?? []).length === 0 && (
          <p className="col-span-3 py-10 text-center text-gray-500">No warehouses yet.</p>
        )}
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h2 className="mb-4 text-lg font-semibold">Add Warehouse</h2>
            <form onSubmit={(e) => { e.preventDefault(); createMutation.mutate(form); }} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium">Name *</label>
                <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required className="w-full rounded-lg border px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Code *</label>
                <input value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))} required className="w-full rounded-lg border px-3 py-2 font-mono text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Type</label>
                <select value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as typeof form.type }))} className="w-full rounded-lg border px-3 py-2 text-sm">
                  <option value="MAIN">Main</option>
                  <option value="SATELLITE">Satellite</option>
                  <option value="THIRD_PARTY">Third Party</option>
                  <option value="VIRTUAL">Virtual</option>
                </select>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowCreate(false)} className="rounded-lg border px-4 py-2 text-sm">Cancel</button>
                <button type="submit" disabled={createMutation.isPending} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm text-white disabled:opacity-60">
                  {createMutation.isPending ? "Creating..." : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
