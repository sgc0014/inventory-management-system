import { inngest } from "../client";

/**
 * Runs every hour.
 * Scans for:
 *  1. Overdue purchase orders (expected date passed, not yet RECEIVED/CLOSED)
 *  2. Overdue transfers (expected date passed, not yet COMPLETED/CANCELLED)
 *  3. Stale low-stock alerts that are now resolved (stock was replenished)
 */

interface OverduePO {
  tenantId: string;
  poId: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  warehouseId: string;
  warehouseName: string;
  expectedDate: string;
  daysOverdue: number;
}

interface OverdueTransfer {
  tenantId: string;
  transferId: string;
  transferNumber: string;
  fromWarehouseId: string;
  fromWarehouseName: string;
  toWarehouseId: string;
  toWarehouseName: string;
  expectedDate: string;
  daysOverdue: number;
}

interface StaleAlertResolution {
  alertId: string;
  tenantId: string;
  type: "LOW_STOCK" | "EXPIRY";
  resolvedAt: string;
  reason: string;
}

export const syncStockAlertsJob = inngest.createFunction(
  {
    id: "sync-stock-alerts",
    name: "Sync Stock Alerts Hourly",
  },
  { cron: "0 * * * *" },
  async ({ step, logger }) => {
    const runAt = new Date().toISOString();
    logger.info("Starting hourly stock-alert sync", { runAt });

    // ── Step 1: Find overdue purchase orders ─────────────────────────────────
    const overduePOs = await step.run(
      "check-overdue-pos",
      async (): Promise<OverduePO[]> => {
        const now = new Date();

        /**
         * Replace with your DB query, e.g.:
         *
         * const pos = await prisma.purchaseOrder.findMany({
         *   where: {
         *     status: { in: ["DRAFT", "SENT", "CONFIRMED", "PARTIAL"] },
         *     expectedDate: { lt: now, not: null },
         *   },
         *   include: { supplier: true, warehouse: true },
         * });
         *
         * return pos.map(po => ({
         *   tenantId: po.tenantId,
         *   poId: po.id,
         *   poNumber: po.number,
         *   supplierId: po.supplierId,
         *   supplierName: po.supplier.name,
         *   warehouseId: po.warehouseId,
         *   warehouseName: po.warehouse.name,
         *   expectedDate: po.expectedDate!.toISOString(),
         *   daysOverdue: Math.floor((now.getTime() - po.expectedDate!.getTime()) / 86400000),
         * }));
         */
        logger.info("Checked overdue POs", { now: now.toISOString() });
        return [];
      }
    );

    // ── Step 2: Upsert OVERDUE_PO alerts ─────────────────────────────────────
    const poAlertResults = await step.run(
      "upsert-overdue-po-alerts",
      async (): Promise<{ upserted: number; skipped: number }> => {
        let upserted = 0;
        let skipped = 0;

        for (const po of overduePOs) {
          /**
           * await prisma.stockAlert.upsert({
           *   where: { tenantId_referenceId_type: { tenantId: po.tenantId, referenceId: po.poId, type: "OVERDUE_PO" } },
           *   create: {
           *     tenantId: po.tenantId,
           *     type: "OVERDUE_PO",
           *     referenceId: po.poId,
           *     referenceType: "PURCHASE_ORDER",
           *     severity: po.daysOverdue >= 7 ? "HIGH" : "MEDIUM",
           *     message: `PO ${po.poNumber} is ${po.daysOverdue} day(s) overdue`,
           *     metadata: po,
           *   },
           *   update: {
           *     daysOverdue: po.daysOverdue,
           *     updatedAt: new Date(),
           *   },
           * });
           */
          upserted++;
        }

        logger.info("PO alerts upserted", { upserted, skipped });
        return { upserted, skipped };
      }
    );

    // ── Step 3: Find overdue transfers ───────────────────────────────────────
    const overdueTransfers = await step.run(
      "check-overdue-transfers",
      async (): Promise<OverdueTransfer[]> => {
        const now = new Date();

        /**
         * Replace with your DB query, e.g.:
         *
         * const transfers = await prisma.stockTransfer.findMany({
         *   where: {
         *     status: { in: ["PENDING", "DISPATCHED"] },
         *     expectedDate: { lt: now, not: null },
         *   },
         *   include: { fromWarehouse: true, toWarehouse: true },
         * });
         *
         * return transfers.map(t => ({
         *   tenantId: t.tenantId,
         *   transferId: t.id,
         *   transferNumber: t.number,
         *   fromWarehouseId: t.fromWarehouseId,
         *   fromWarehouseName: t.fromWarehouse.name,
         *   toWarehouseId: t.toWarehouseId,
         *   toWarehouseName: t.toWarehouse.name,
         *   expectedDate: t.expectedDate!.toISOString(),
         *   daysOverdue: Math.floor((now.getTime() - t.expectedDate!.getTime()) / 86400000),
         * }));
         */
        logger.info("Checked overdue transfers", { now: now.toISOString() });
        return [];
      }
    );

    // ── Step 4: Upsert OVERDUE_TRANSFER alerts ────────────────────────────────
    const transferAlertResults = await step.run(
      "upsert-overdue-transfer-alerts",
      async (): Promise<{ upserted: number; skipped: number }> => {
        let upserted = 0;
        let skipped = 0;

        for (const transfer of overdueTransfers) {
          /**
           * await prisma.stockAlert.upsert({ ... });
           */
          void transfer; // used above in real impl
          upserted++;
        }

        logger.info("Transfer alerts upserted", { upserted, skipped });
        return { upserted, skipped };
      }
    );

    // ── Step 5: Resolve stale alerts whose condition no longer applies ────────
    const staleResolutions = await step.run(
      "resolve-stale-alerts",
      async (): Promise<StaleAlertResolution[]> => {
        const resolved: StaleAlertResolution[] = [];
        const now = new Date().toISOString();

        /**
         * 1. Resolve LOW_STOCK alerts where currentQty > reorderPoint:
         *
         * const lowStockAlerts = await prisma.stockAlert.findMany({
         *   where: { type: "LOW_STOCK", resolvedAt: null },
         *   include: { stock: true },
         * });
         *
         * for (const alert of lowStockAlerts) {
         *   if (alert.stock && alert.stock.qty > (alert.stock.product.reorderPoint ?? 0)) {
         *     await prisma.stockAlert.update({
         *       where: { id: alert.id },
         *       data: { resolvedAt: new Date(), resolvedReason: "STOCK_REPLENISHED" },
         *     });
         *     resolved.push({ alertId: alert.id, tenantId: alert.tenantId, type: "LOW_STOCK",
         *                     resolvedAt: now, reason: "STOCK_REPLENISHED" });
         *   }
         * }
         *
         * 2. Resolve OVERDUE_PO alerts where PO is now received/closed:
         *
         * const overduePOAlerts = await prisma.stockAlert.findMany({
         *   where: { type: "OVERDUE_PO", resolvedAt: null },
         *   include: { purchaseOrder: true },
         * });
         *
         * for (const alert of overduePOAlerts) {
         *   if (["RECEIVED", "CLOSED", "CANCELLED"].includes(alert.purchaseOrder?.status ?? "")) {
         *     await prisma.stockAlert.update({ where: { id: alert.id },
         *       data: { resolvedAt: new Date(), resolvedReason: "PO_COMPLETED" } });
         *     resolved.push({ alertId: alert.id, tenantId: alert.tenantId, type: "LOW_STOCK",
         *                     resolvedAt: now, reason: "PO_COMPLETED" });
         *   }
         * }
         */

        logger.info("Stale alerts resolved", { count: resolved.length });
        return resolved;
      }
    );

    const summary = {
      success: true,
      runAt,
      overduePOs: {
        count: overduePOs.length,
        alertsUpserted: poAlertResults.upserted,
      },
      overdueTransfers: {
        count: overdueTransfers.length,
        alertsUpserted: transferAlertResults.upserted,
      },
      staleAlertsResolved: staleResolutions.length,
    };

    logger.info("Stock alert sync complete", summary);
    return summary;
  }
);
