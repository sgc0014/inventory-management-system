"use client";

import { use } from "react";
import { trpc } from "@/lib/trpc";
import Link from "next/link";
import { useState } from "react";

export default function WarehouseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [tab, setTab] = useState<"stock" | "locations">("stock");
  const [showAddLocation, setShowAddLocation] = useState(false);
  const [locationForm, setLocationForm] = useState({ aisle: "", bay: "", shelf: "", bin: "" });

  const { data: warehouse, isLoading, refetch } = trpc.warehouses.get.useQuery({ id });
  const { data: stockLevels } = trpc.stock.getLevels.useQuery({ warehouseId: id, pageSize: 100 });
  const createLocationMutation = trpc.warehouses.createLocation.useMutation({
    onSuccess: () => { setShowAddLocation(false); void refetch(); },
  });

  if (isLoading) return <div className="flex h-48 items-center justify-center"><div className="h-6 w-6 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" /></div>;
  if (!warehouse) return <p className="text-gray-500">Warehouse not found.</p>;

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Link href="/warehouses" className="hover:text-indigo-600">Warehouses</Link>
            <span>/</span>
            <span>{warehouse.name}</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold text-gray-900">{warehouse.name}</h1>
          <p className="font-mono text-xs text-gray-500">{warehouse.code} · {warehouse.type}</p>
        </div>
        {tab === "locations" && (
          <button onClick={() => setShowAddLocation(true)} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm text-white hover:bg-indigo-700">
            + Add Location
          </button>
        )}
      </div>

      <div className="flex border-b">
        {(["stock", "locations"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`border-b-2 px-4 py-2 text-sm font-medium ${tab === t ? "border-indigo-600 text-indigo-600" : "border-transparent text-gray-500"}`}>
            {t === "stock" ? "Stock Levels" : "Locations"}
          </button>
        ))}
      </div>

      {tab === "stock" && (
        <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs font-medium uppercase text-gray-500">
              <tr>
                <th className="px-5 py-3 text-left">Product</th>
                <th className="px-3 py-3 text-left">SKU</th>
                <th className="px-3 py-3 text-left">Location</th>
                <th className="px-3 py-3 text-right">On Hand</th>
                <th className="px-3 py-3 text-right">Reserved</th>
                <th className="px-3 py-3 text-right">Available</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(stockLevels?.items ?? []).map((sl) => (
                <tr key={sl.id} className="hover:bg-gray-50">
                  <td className="px-5 py-3 font-medium">
                    <Link href={`/products/${sl.product.id}`} className="hover:text-indigo-600">{sl.product.name}</Link>
                  </td>
                  <td className="px-3 py-3 font-mono text-xs text-gray-500">{sl.product.sku}</td>
                  <td className="px-3 py-3 text-gray-500">{sl.location ? [sl.location.aisle, sl.location.bin].filter(Boolean).join("-") || "—" : "—"}</td>
                  <td className="px-3 py-3 text-right">{Number(sl.qtyOnHand).toFixed(2)}</td>
                  <td className="px-3 py-3 text-right text-red-600">{Number(sl.qtyReserved).toFixed(2)}</td>
                  <td className="px-3 py-3 text-right font-medium text-green-600">
                    {(Number(sl.qtyOnHand) - Number(sl.qtyReserved)).toFixed(2)}
                  </td>
                </tr>
              ))}
              {(stockLevels?.items ?? []).length === 0 && (
                <tr><td colSpan={6} className="py-6 text-center text-gray-500">No stock in this warehouse.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === "locations" && (
        <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs font-medium uppercase text-gray-500">
              <tr>
                <th className="px-5 py-3 text-left">Aisle</th>
                <th className="px-3 py-3 text-left">Bay</th>
                <th className="px-3 py-3 text-left">Shelf</th>
                <th className="px-3 py-3 text-left">Bin</th>
                <th className="px-3 py-3 text-left">Barcode</th>
                <th className="px-3 py-3 text-left">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {warehouse.locations.map((loc) => (
                <tr key={loc.id} className="hover:bg-gray-50">
                  <td className="px-5 py-3 text-gray-600">{loc.aisle ?? "—"}</td>
                  <td className="px-3 py-3 text-gray-500">{loc.bay ?? "—"}</td>
                  <td className="px-3 py-3 text-gray-500">{loc.shelf ?? "—"}</td>
                  <td className="px-3 py-3 text-gray-500">{loc.bin ?? "—"}</td>
                  <td className="px-3 py-3 font-mono text-xs text-gray-400">{loc.barcode ?? "—"}</td>
                  <td className="px-3 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs ${loc.isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"}`}>
                      {loc.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                </tr>
              ))}
              {warehouse.locations.length === 0 && (
                <tr><td colSpan={6} className="py-6 text-center text-gray-500">No locations defined.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {showAddLocation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h2 className="mb-4 text-lg font-semibold">Add Location</h2>
            <form onSubmit={(e) => { e.preventDefault(); createLocationMutation.mutate({ warehouseId: id, aisle: locationForm.aisle || undefined, bay: locationForm.bay || undefined, shelf: locationForm.shelf || undefined, bin: locationForm.bin || undefined }); }} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-sm font-medium">Aisle</label>
                  <input value={locationForm.aisle} onChange={(e) => setLocationForm((f) => ({ ...f, aisle: e.target.value }))} className="w-full rounded-lg border px-3 py-2 text-sm" placeholder="A" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium">Bay</label>
                  <input value={locationForm.bay} onChange={(e) => setLocationForm((f) => ({ ...f, bay: e.target.value }))} className="w-full rounded-lg border px-3 py-2 text-sm" placeholder="01" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium">Shelf</label>
                  <input value={locationForm.shelf} onChange={(e) => setLocationForm((f) => ({ ...f, shelf: e.target.value }))} className="w-full rounded-lg border px-3 py-2 text-sm" placeholder="B" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium">Bin</label>
                  <input value={locationForm.bin} onChange={(e) => setLocationForm((f) => ({ ...f, bin: e.target.value }))} className="w-full rounded-lg border px-3 py-2 text-sm" placeholder="01" />
                </div>
              </div>
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setShowAddLocation(false)} className="rounded-lg border px-4 py-2 text-sm">Cancel</button>
                <button type="submit" disabled={createLocationMutation.isPending} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm text-white disabled:opacity-60">
                  {createLocationMutation.isPending ? "Adding..." : "Add Location"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
