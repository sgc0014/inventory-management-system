"use client";

import { useState } from "react";
import { use } from "react";
import { trpc } from "@/lib/trpc";
import { format } from "date-fns";
import Link from "next/link";

type Tab = "overview" | "stock" | "batches" | "movements" | "variants" | "suppliers";

export default function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [tab, setTab] = useState<Tab>("overview");
  const [editMode, setEditMode] = useState(false);

  const { data: product, isLoading, refetch } = trpc.products.get.useQuery({ id });
  const updateMutation = trpc.products.update.useMutation({
    onSuccess: () => { setEditMode(false); void refetch(); },
  });

  const [editForm, setEditForm] = useState({
    name: "",
    reorderPoint: 0,
    reorderQty: 0,
    notes: "",
  });

  if (isLoading) {
    return (
      <div className="flex h-48 items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
      </div>
    );
  }

  if (!product) {
    return <p className="text-gray-500">Product not found.</p>;
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: "overview", label: "Overview" },
    { key: "stock", label: "Stock Levels" },
    { key: "batches", label: "Batches" },
    { key: "movements", label: "Movements" },
    ...(product.hasVariants ? [{ key: "variants" as Tab, label: "Variants" }] : []),
    { key: "suppliers", label: "Suppliers" },
  ];

  const movementTypeColors: Record<string, string> = {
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

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Link href="/products" className="hover:text-indigo-600">Products</Link>
            <span>/</span>
            <span>{product.name}</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold text-gray-900">{product.name}</h1>
          <p className="font-mono text-sm text-gray-500">{product.sku}</p>
        </div>
        <div className="flex gap-2">
          <span className={`rounded-full px-3 py-1 text-xs font-medium ${product.isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"}`}>
            {product.isActive ? "Active" : "Inactive"}
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`border-b-2 px-4 py-2 text-sm font-medium transition-colors ${
              tab === t.key
                ? "border-indigo-600 text-indigo-600"
                : "border-transparent text-gray-500 hover:text-gray-700"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === "overview" && (
        <div className="rounded-xl border bg-white p-6 shadow-sm">
          {!editMode ? (
            <>
              <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
                {[
                  ["SKU", product.sku],
                  ["Barcode", product.barcode ?? "—"],
                  ["Category", product.category?.name ?? "—"],
                  ["Unit", product.unit?.abbreviation ?? "—"],
                  ["Cost Method", product.costMethod],
                  ["Reorder Point", Number(product.reorderPoint).toFixed(2)],
                  ["Reorder Qty", Number(product.reorderQty).toFixed(2)],
                  ["Lead Time (days)", product.leadTimeDays],
                  ["Has Variants", product.hasVariants ? "Yes" : "No"],
                  ["Has Batches", product.hasBatches ? "Yes" : "No"],
                  ["Has Expiry Tracking", product.hasExpiry ? "Yes" : "No"],
                  ["Created", format(new Date(product.createdAt), "MMM d, yyyy")],
                ].map(([label, value]) => (
                  <div key={String(label)}>
                    <dt className="text-xs font-medium uppercase text-gray-400">{label}</dt>
                    <dd className="mt-1 text-sm text-gray-800">{String(value)}</dd>
                  </div>
                ))}
              </div>
              {product.notes && (
                <div className="mt-4 border-t pt-4">
                  <p className="text-xs font-medium uppercase text-gray-400">Notes</p>
                  <p className="mt-1 text-sm text-gray-700">{product.notes}</p>
                </div>
              )}
              <div className="mt-6">
                <button
                  onClick={() => {
                    setEditForm({
                      name: product.name,
                      reorderPoint: Number(product.reorderPoint),
                      reorderQty: Number(product.reorderQty),
                      notes: product.notes ?? "",
                    });
                    setEditMode(true);
                  }}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                >
                  Edit Product
                </button>
              </div>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateMutation.mutate({ id, ...editForm });
              }}
              className="space-y-4"
            >
              <div>
                <label className="mb-1 block text-sm font-medium">Name</label>
                <input
                  value={editForm.name}
                  onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm font-medium">Reorder Point</label>
                  <input
                    type="number"
                    step="0.01"
                    value={editForm.reorderPoint}
                    onChange={(e) => setEditForm((f) => ({ ...f, reorderPoint: parseFloat(e.target.value) || 0 }))}
                    className="w-full rounded-lg border px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium">Reorder Qty</label>
                  <input
                    type="number"
                    step="0.01"
                    value={editForm.reorderQty}
                    onChange={(e) => setEditForm((f) => ({ ...f, reorderQty: parseFloat(e.target.value) || 0 }))}
                    className="w-full rounded-lg border px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Notes</label>
                <textarea
                  value={editForm.notes}
                  onChange={(e) => setEditForm((f) => ({ ...f, notes: e.target.value }))}
                  rows={3}
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                />
              </div>
              <div className="flex gap-3">
                <button
                  type="submit"
                  disabled={updateMutation.isPending}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {updateMutation.isPending ? "Saving..." : "Save Changes"}
                </button>
                <button
                  type="button"
                  onClick={() => setEditMode(false)}
                  className="rounded-lg border px-4 py-2 text-sm text-gray-700"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {tab === "stock" && (
        <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs font-medium uppercase text-gray-500">
              <tr>
                <th className="px-5 py-3 text-left">Warehouse</th>
                <th className="px-3 py-3 text-left">Location</th>
                <th className="px-3 py-3 text-left">Variant</th>
                <th className="px-3 py-3 text-right">On Hand</th>
                <th className="px-3 py-3 text-right">Reserved</th>
                <th className="px-3 py-3 text-right">Available</th>
                <th className="px-3 py-3 text-right">In Transit</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {product.stockLevels.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-gray-500">No stock records</td>
                </tr>
              )}
              {product.stockLevels.map((sl) => (
                <tr key={sl.id} className="hover:bg-gray-50">
                  <td className="px-5 py-3 font-medium">{sl.warehouse.name}</td>
                  <td className="px-3 py-3 text-gray-500">{sl.location ? [sl.location.aisle, sl.location.bin].filter(Boolean).join("-") || "—" : "—"}</td>
                  <td className="px-3 py-3 text-gray-500">{sl.variant?.name ?? "—"}</td>
                  <td className="px-3 py-3 text-right font-medium">{Number(sl.qtyOnHand).toFixed(2)}</td>
                  <td className="px-3 py-3 text-right text-red-600">{Number(sl.qtyReserved).toFixed(2)}</td>
                  <td className="px-3 py-3 text-right text-green-600">
                    {(Number(sl.qtyOnHand) - Number(sl.qtyReserved)).toFixed(2)}
                  </td>
                  <td className="px-3 py-3 text-right text-blue-600">{Number(sl.qtyInTransit).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "batches" && (
        <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs font-medium uppercase text-gray-500">
              <tr>
                <th className="px-5 py-3 text-left">Batch #</th>
                <th className="px-3 py-3 text-left">Lot #</th>
                <th className="px-3 py-3 text-left">Expiry Date</th>
                <th className="px-3 py-3 text-right">Initial Qty</th>
                <th className="px-3 py-3 text-right">Remaining</th>
                <th className="px-3 py-3 text-right">Unit Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {product.batches.length === 0 && (
                <tr><td colSpan={6} className="py-6 text-center text-gray-500">No batches</td></tr>
              )}
              {product.batches.map((b) => (
                <tr key={b.id} className="hover:bg-gray-50">
                  <td className="px-5 py-3 font-mono text-xs">{b.batchNumber}</td>
                  <td className="px-3 py-3 font-mono text-xs text-gray-500">{b.lotNumber ?? "—"}</td>
                  <td className="px-3 py-3">
                    {b.expiryDate ? (
                      <span className={`${new Date(b.expiryDate) < new Date() ? "text-red-600" : "text-gray-700"}`}>
                        {format(new Date(b.expiryDate), "MMM d, yyyy")}
                      </span>
                    ) : "—"}
                  </td>
                  <td className="px-3 py-3 text-right">{Number(b.qtyInitial).toFixed(2)}</td>
                  <td className="px-3 py-3 text-right font-medium">{Number(b.qtyRemaining).toFixed(2)}</td>
                  <td className="px-3 py-3 text-right">${Number(b.costPerUnit).toFixed(4)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "movements" && (
        <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs font-medium uppercase text-gray-500">
              <tr>
                <th className="px-5 py-3 text-left">Date</th>
                <th className="px-3 py-3 text-left">Type</th>
                <th className="px-3 py-3 text-left">Warehouse</th>
                <th className="px-3 py-3 text-right">Qty</th>
                <th className="px-3 py-3 text-right">Unit Cost</th>
                <th className="px-3 py-3 text-left">By</th>
                <th className="px-3 py-3 text-left">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {product.recentMovements.length === 0 && (
                <tr><td colSpan={7} className="py-6 text-center text-gray-500">No movements</td></tr>
              )}
              {product.recentMovements.map((m) => (
                <tr key={m.id} className="hover:bg-gray-50">
                  <td className="px-5 py-3 text-xs text-gray-500">
                    {format(new Date(m.createdAt), "MMM d, yyyy HH:mm")}
                  </td>
                  <td className="px-3 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${movementTypeColors[m.type] ?? "bg-gray-100 text-gray-700"}`}>
                      {m.type}
                    </span>
                  </td>
                  <td className="px-3 py-3">{m.warehouse.name}</td>
                  <td className="px-3 py-3 text-right font-medium">{Number(m.qty).toFixed(2)}</td>
                  <td className="px-3 py-3 text-right">${Number(m.unitCost).toFixed(4)}</td>
                  <td className="px-3 py-3 text-gray-500">{m.user.name}</td>
                  <td className="px-3 py-3 text-xs text-gray-400">{m.notes ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "variants" && (
        <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs font-medium uppercase text-gray-500">
              <tr>
                <th className="px-5 py-3 text-left">Variant Name</th>
                <th className="px-3 py-3 text-left">SKU</th>
                <th className="px-3 py-3 text-left">Barcode</th>
                <th className="px-3 py-3 text-left">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {product.variants.map((v) => (
                <tr key={v.id} className="hover:bg-gray-50">
                  <td className="px-5 py-3 font-medium">{v.name}</td>
                  <td className="px-3 py-3 font-mono text-xs">{v.sku}</td>
                  <td className="px-3 py-3 font-mono text-xs text-gray-500">{v.barcode ?? "—"}</td>
                  <td className="px-3 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs ${v.isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"}`}>
                      {v.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "suppliers" && (
        <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs font-medium uppercase text-gray-500">
              <tr>
                <th className="px-5 py-3 text-left">Supplier</th>
                <th className="px-3 py-3 text-left">Supplier SKU</th>
                <th className="px-3 py-3 text-right">Unit Cost</th>
                <th className="px-3 py-3 text-right">Min Order Qty</th>
                <th className="px-3 py-3 text-left">Preferred</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {product.productSuppliers.map((ps) => (
                <tr key={ps.id} className="hover:bg-gray-50">
                  <td className="px-5 py-3 font-medium">{ps.supplier.name}</td>
                  <td className="px-3 py-3 font-mono text-xs">{ps.supplierSku ?? "—"}</td>
                  <td className="px-3 py-3 text-right">${Number(ps.unitCost).toFixed(4)}</td>
                  <td className="px-3 py-3 text-right">{Number(ps.minOrderQty).toFixed(2)}</td>
                  <td className="px-3 py-3">
                    {ps.isPreferred && (
                      <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs text-indigo-700">Preferred</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
