"use client";

import { use, useState } from "react";
import { trpc } from "@/lib/trpc";
import Link from "next/link";

type WorkflowStep = "count" | "review" | "approve";

export default function StocktakeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [step, setStep] = useState<WorkflowStep>("count");
  const [counts, setCounts] = useState<Record<string, string>>({});

  const { data: stocktake, isLoading, refetch } = trpc.stocktakes.get.useQuery({ id });
  const { data: review } = trpc.stocktakes.review.useQuery({ id }, { enabled: step === "review" || step === "approve" });

  const startMutation = trpc.stocktakes.start.useMutation({ onSuccess: () => void refetch() });
  const submitCountsMutation = trpc.stocktakes.submitCounts.useMutation({
    onSuccess: () => { setStep("review"); void refetch(); },
  });
  const approveMutation = trpc.stocktakes.approve.useMutation({ onSuccess: () => void refetch() });
  const cancelMutation = trpc.stocktakes.cancel.useMutation({ onSuccess: () => void refetch() });

  if (isLoading) return <div className="flex h-48 items-center justify-center"><div className="h-6 w-6 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" /></div>;
  if (!stocktake) return <p>Stocktake not found.</p>;

  const STATUS_COLORS: Record<string, string> = {
    DRAFT: "bg-gray-100 text-gray-700",
    IN_PROGRESS: "bg-yellow-100 text-yellow-700",
    COMPLETED: "bg-green-100 text-green-700",
    CANCELLED: "bg-red-100 text-red-700",
  };

  function handleSubmitCounts() {
    const countData = stocktake!.items.map((item) => ({
      itemId: item.id,
      qtyCounted: parseFloat(counts[item.id] ?? "0") || 0,
    }));
    submitCountsMutation.mutate({ id, counts: countData });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Link href="/stocktakes" className="hover:text-indigo-600">Stocktakes</Link>
            <span>/</span>
            <span>{stocktake.reference ?? id.slice(0, 8)}</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold">{stocktake.reference ?? "Stocktake"}</h1>
          <p className="text-sm text-gray-500">{stocktake.warehouse.name}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className={`rounded-full px-3 py-1 text-sm font-medium ${STATUS_COLORS[stocktake.status]}`}>{stocktake.status.replace("_", " ")}</span>
          {stocktake.status === "DRAFT" && (
            <>
              <button onClick={() => startMutation.mutate({ id })} disabled={startMutation.isPending} className="rounded-lg bg-yellow-500 px-3 py-1.5 text-sm text-white hover:bg-yellow-600 disabled:opacity-60">
                Start Count
              </button>
              <button onClick={() => { if (confirm("Cancel?")) cancelMutation.mutate({ id }); }} className="rounded-lg border border-red-300 px-3 py-1.5 text-sm text-red-600">Cancel</button>
            </>
          )}
        </div>
      </div>

      {/* Workflow Steps */}
      {stocktake.status === "IN_PROGRESS" && (
        <>
          <div className="flex gap-4 border-b pb-2">
            {(["count", "review", "approve"] as WorkflowStep[]).map((s, i) => (
              <button key={s} onClick={() => setStep(s)} className={`flex items-center gap-2 pb-2 text-sm font-medium border-b-2 -mb-0.5 ${step === s ? "border-indigo-600 text-indigo-600" : "border-transparent text-gray-500"}`}>
                <span className={`flex h-5 w-5 items-center justify-center rounded-full text-xs ${step === s ? "bg-indigo-600 text-white" : "bg-gray-200 text-gray-600"}`}>{i + 1}</span>
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </button>
            ))}
          </div>

          {step === "count" && (
            <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
              <div className="border-b px-5 py-4 flex items-center justify-between">
                <h2 className="font-semibold">Count Sheet ({stocktake.items.length} items)</h2>
                <button onClick={handleSubmitCounts} disabled={submitCountsMutation.isPending} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm text-white hover:bg-indigo-700 disabled:opacity-60">
                  {submitCountsMutation.isPending ? "Submitting..." : "Submit Counts"}
                </button>
              </div>
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-xs font-medium uppercase text-gray-500">
                  <tr>
                    <th className="px-5 py-3 text-left">Product</th>
                    <th className="px-3 py-3 text-left">SKU</th>
                    <th className="px-3 py-3 text-left">Location</th>
                    {!stocktake.blindCount && <th className="px-3 py-3 text-right">Expected</th>}
                    <th className="px-3 py-3 text-right">Counted</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {stocktake.items.map((item) => (
                    <tr key={item.id} className="hover:bg-gray-50">
                      <td className="px-5 py-2 font-medium">{item.product.name}</td>
                      <td className="px-3 py-2 font-mono text-xs text-gray-400">{item.product.sku}</td>
                      <td className="px-3 py-2 text-gray-500">{item.location ? [item.location.aisle, item.location.bin].filter(Boolean).join("-") || "—" : "—"}</td>
                      {!stocktake.blindCount && (
                        <td className="px-3 py-2 text-right text-gray-500">{Number(item.qtyExpected).toFixed(2)}</td>
                      )}
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={counts[item.id] ?? (item.qtyCounted !== null ? String(Number(item.qtyCounted)) : "")}
                          onChange={(e) => setCounts((c) => ({ ...c, [item.id]: e.target.value }))}
                          className="w-24 rounded border px-2 py-1 text-right text-sm"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {step === "review" && review && (
            <div className="space-y-4">
              {/* Summary */}
              <div className="grid grid-cols-4 gap-4">
                {[
                  ["Total Items", review.summary.totalItems],
                  ["Items with Variance", review.summary.itemsWithVariance],
                  ["Positive Variances", review.summary.totalPositiveVariance],
                  ["Variance Value", `$${review.summary.totalVarianceValue.toFixed(2)}`],
                ].map(([label, val]) => (
                  <div key={String(label)} className="rounded-xl border bg-white p-4 shadow-sm">
                    <p className="text-xs text-gray-500">{label}</p>
                    <p className="mt-1 text-2xl font-bold text-gray-900">{String(val)}</p>
                  </div>
                ))}
              </div>

              <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-xs font-medium uppercase text-gray-500">
                    <tr>
                      <th className="px-5 py-3 text-left">Product</th>
                      <th className="px-3 py-3 text-right">Expected</th>
                      <th className="px-3 py-3 text-right">Counted</th>
                      <th className="px-3 py-3 text-right">Variance</th>
                      <th className="px-3 py-3 text-right">Variance Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {review.varianceReport.filter((r) => r.variance !== 0).map((r) => (
                      <tr key={r.id} className="hover:bg-gray-50">
                        <td className="px-5 py-2 font-medium">{r.product?.name}</td>
                        <td className="px-3 py-2 text-right">{r.qtyExpected.toFixed(2)}</td>
                        <td className="px-3 py-2 text-right">{r.qtyCounted.toFixed(2)}</td>
                        <td className={`px-3 py-2 text-right font-medium ${r.variance > 0 ? "text-green-600" : "text-red-600"}`}>
                          {r.variance > 0 ? "+" : ""}{r.variance.toFixed(2)}
                        </td>
                        <td className={`px-3 py-2 text-right ${r.varianceValue > 0 ? "text-green-600" : "text-red-600"}`}>
                          ${Math.abs(r.varianceValue).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                    {review.varianceReport.filter((r) => r.variance !== 0).length === 0 && (
                      <tr><td colSpan={5} className="py-6 text-center text-green-600">No variances found!</td></tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end gap-3">
                <button onClick={() => setStep("count")} className="rounded-lg border px-4 py-2 text-sm">Back to Count</button>
                <button onClick={() => setStep("approve")} className="rounded-lg bg-green-600 px-4 py-2 text-sm text-white hover:bg-green-700">
                  Proceed to Approve
                </button>
              </div>
            </div>
          )}

          {step === "approve" && (
            <div className="rounded-xl border bg-white p-6 shadow-sm">
              <h2 className="mb-2 text-lg font-semibold">Approve Stocktake</h2>
              <p className="mb-4 text-sm text-gray-600">
                Approving will post variance adjustments as stock movements and mark this stocktake as completed.
              </p>
              {review && review.summary.totalVarianceValue !== 0 && (
                <div className="mb-4 rounded-lg bg-yellow-50 border border-yellow-200 p-3 text-sm text-yellow-800">
                  Total variance value: ${Math.abs(review.summary.totalVarianceValue).toFixed(2)} will be posted.
                </div>
              )}
              <div className="flex gap-3">
                <button onClick={() => approveMutation.mutate({ id })} disabled={approveMutation.isPending} className="rounded-lg bg-green-600 px-6 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-60">
                  {approveMutation.isPending ? "Approving..." : "Approve & Post Adjustments"}
                </button>
                <button onClick={() => setStep("review")} className="rounded-lg border px-4 py-2 text-sm">Back</button>
              </div>
            </div>
          )}
        </>
      )}

      {stocktake.status === "COMPLETED" && (
        <div className="rounded-xl border bg-green-50 p-5 shadow-sm">
          <p className="font-semibold text-green-700">Stocktake Completed</p>
          <p className="text-sm text-green-600">Total variance value: ${Number(stocktake.varianceTotal ?? 0).toFixed(2)}</p>
        </div>
      )}
    </div>
  );
}
