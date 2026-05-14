"use client";

import { useState } from "react";
import { trpc } from "@/lib/trpc";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

const createProductSchema = z.object({
  name: z.string().min(1, "Name is required"),
  sku: z.string().min(1, "SKU is required"),
  barcode: z.string().optional(),
  reorderPoint: z.number().min(0).default(0),
  costMethod: z.enum(["FIFO", "LIFO", "WEIGHTED_AVERAGE", "STANDARD"]).default("WEIGHTED_AVERAGE"),
});

type CreateProductForm = z.infer<typeof createProductSchema>;

export default function ProductsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [importModal, setImportModal] = useState(false);
  const [csvData, setCsvData] = useState("");

  const { data, isLoading, refetch } = trpc.products.list.useQuery({
    page,
    pageSize: 25,
    search: search || undefined,
  });

  const createMutation = trpc.products.create.useMutation({
    onSuccess: () => {
      setShowCreateModal(false);
      void refetch();
      form.reset();
    },
  });

  const deleteMutation = trpc.products.delete.useMutation({
    onSuccess: () => void refetch(),
  });

  const exportCsvQuery = trpc.products.exportCSV.useQuery(undefined, { enabled: false });

  const importMutation = trpc.products.importCSV.useMutation({
    onSuccess: (result) => {
      setImportModal(false);
      setCsvData("");
      alert(`Import complete: ${result.created} created, ${result.updated} updated${result.errors.length > 0 ? `, ${result.errors.length} errors` : ""}`);
      void refetch();
    },
  });

  const form = useForm<CreateProductForm>({
    resolver: zodResolver(createProductSchema),
    defaultValues: { costMethod: "WEIGHTED_AVERAGE", reorderPoint: 0 },
  });

  function handleExport() {
    exportCsvQuery.refetch().then(({ data: csv }) => {
      if (!csv) return;
      const blob = new Blob([csv], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "products.csv";
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  const statusBadge = (isActive: boolean) =>
    isActive ? (
      <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">Active</span>
    ) : (
      <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">Inactive</span>
    );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Products</h1>
        <div className="flex gap-2">
          <button
            onClick={() => setImportModal(true)}
            className="rounded-lg border bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50"
          >
            Import CSV
          </button>
          <button
            onClick={handleExport}
            className="rounded-lg border bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50"
          >
            Export CSV
          </button>
          <button
            onClick={() => setShowCreateModal(true)}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            + Add Product
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="flex gap-3">
        <input
          type="text"
          placeholder="Search by name, SKU, or barcode..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="w-96 rounded-lg border px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
        {isLoading ? (
          <div className="flex h-48 items-center justify-center">
            <div className="h-6 w-6 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs font-medium uppercase text-gray-500">
              <tr>
                <th className="px-5 py-3 text-left">SKU</th>
                <th className="px-3 py-3 text-left">Name</th>
                <th className="px-3 py-3 text-left">Category</th>
                <th className="px-3 py-3 text-left">Unit</th>
                <th className="px-3 py-3 text-right">On Hand</th>
                <th className="px-3 py-3 text-right">Available</th>
                <th className="px-3 py-3 text-right">Reorder Pt.</th>
                <th className="px-3 py-3 text-left">Status</th>
                <th className="px-3 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {(data?.items ?? []).length === 0 && (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-gray-500">
                    No products found.
                  </td>
                </tr>
              )}
              {(data?.items ?? []).map((p) => (
                <tr key={p.id} className="hover:bg-gray-50">
                  <td className="px-5 py-3 font-mono text-xs text-gray-600">{p.sku}</td>
                  <td className="px-3 py-3 font-medium text-gray-900">
                    <Link href={`/products/${p.id}`} className="hover:text-indigo-600">
                      {p.name}
                    </Link>
                  </td>
                  <td className="px-3 py-3 text-gray-600">{p.category?.name ?? "—"}</td>
                  <td className="px-3 py-3 text-gray-600">{p.unit?.abbreviation ?? "—"}</td>
                  <td className="px-3 py-3 text-right font-medium">{p.totalOnHand.toFixed(2)}</td>
                  <td className="px-3 py-3 text-right">{p.totalAvailable.toFixed(2)}</td>
                  <td className="px-3 py-3 text-right text-gray-500">{Number(p.reorderPoint).toFixed(2)}</td>
                  <td className="px-3 py-3">{statusBadge(p.isActive)}</td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/products/${p.id}`}
                        className="text-xs text-indigo-600 hover:underline"
                      >
                        Edit
                      </Link>
                      <button
                        onClick={() => {
                          if (confirm("Delete this product?")) {
                            deleteMutation.mutate({ id: p.id });
                          }
                        }}
                        className="text-xs text-red-500 hover:underline"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {/* Pagination */}
        {data && data.totalPages > 1 && (
          <div className="flex items-center justify-between border-t px-5 py-3">
            <p className="text-xs text-gray-500">
              Showing {(page - 1) * 25 + 1}–{Math.min(page * 25, data.total)} of {data.total}
            </p>
            <div className="flex gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded border px-3 py-1 text-xs disabled:opacity-40"
              >
                Prev
              </button>
              <button
                disabled={page >= data.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded border px-3 py-1 text-xs disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Create Product Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h2 className="mb-4 text-lg font-semibold">Add Product</h2>
            <form
              onSubmit={form.handleSubmit((data) => createMutation.mutate(data))}
              className="space-y-4"
            >
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Name *</label>
                <input
                  {...form.register("name")}
                  className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="Product name"
                />
                {form.formState.errors.name && (
                  <p className="mt-1 text-xs text-red-500">{form.formState.errors.name.message}</p>
                )}
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">SKU *</label>
                <input
                  {...form.register("sku")}
                  className="w-full rounded-lg border px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="SKU-001"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Barcode</label>
                <input
                  {...form.register("barcode")}
                  className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Reorder Point</label>
                <input
                  type="number"
                  step="0.01"
                  {...form.register("reorderPoint", { valueAsNumber: true })}
                  className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Cost Method</label>
                <select
                  {...form.register("costMethod")}
                  className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="WEIGHTED_AVERAGE">Weighted Average</option>
                  <option value="FIFO">FIFO</option>
                  <option value="LIFO">LIFO</option>
                  <option value="STANDARD">Standard</option>
                </select>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-lg border px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {createMutation.isPending ? "Creating..." : "Create Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Import CSV Modal */}
      {importModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
            <h2 className="mb-2 text-lg font-semibold">Import Products from CSV</h2>
            <p className="mb-4 text-xs text-gray-500">
              Required columns: <code>sku, name</code>. Optional: barcode, description, reorder_point, reorder_qty, lead_time_days, tags
            </p>
            <textarea
              value={csvData}
              onChange={(e) => setCsvData(e.target.value)}
              rows={10}
              placeholder={"sku,name,barcode,reorder_point\nSKU001,Product One,,10\n"}
              className="w-full rounded-lg border px-3 py-2 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <div className="mt-4 flex justify-end gap-3">
              <button
                onClick={() => { setImportModal(false); setCsvData(""); }}
                className="rounded-lg border px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={() => importMutation.mutate({ csvData })}
                disabled={!csvData.trim() || importMutation.isPending}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {importMutation.isPending ? "Importing..." : "Import"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
