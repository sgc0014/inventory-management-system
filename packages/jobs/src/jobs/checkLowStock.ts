import { inngest } from "../client";

/**
 * Triggered whenever a stock movement is created.
 * Checks if the affected product/warehouse is now below its reorder point
 * and upserts an alert record, then fans out notifications.
 */

interface StockMovementCreatedEvent {
  tenantId: string;
  productId: string;
  warehouseId: string;
  /** The movement quantity (positive = in, negative = out) */
  qty: number;
  /** Movement type e.g. RECEIVE | ISSUE | ADJUST | TRANSFER_IN | TRANSFER_OUT */
  movementType: string;
}

interface StockLevel {
  productId: string;
  warehouseId: string;
  tenantId: string;
  currentQty: number;
  reorderPoint: number;
  reorderQty: number;
  productName: string;
  sku: string;
  unit: string;
  warehouseName: string;
}

interface AlertUpsertResult {
  alertId: string | null;
  isNew: boolean;
  wasBelowReorder: boolean;
  isNowBelowReorder: boolean;
  currentQty: number;
  reorderPoint: number;
}

export const checkLowStockJob = inngest.createFunction(
  {
    id: "check-low-stock",
    name: "Check Low Stock After Movement",
    // Throttle: at most 1 run per product+warehouse per 60s to avoid flooding
    throttle: {
      count: 1,
      period: "60s",
      key: "event.data.tenantId + '-' + event.data.productId + '-' + event.data.warehouseId",
    },
  },
  { event: "stock/movement.created" },
  async ({ event, step, logger }) => {
    const { tenantId, productId, warehouseId } =
      event.data as StockMovementCreatedEvent;

    logger.info("Checking low stock", { tenantId, productId, warehouseId });

    // ── Step 1: Fetch current stock levels from the DB ──────────────────────
    const stockLevel = await step.run(
      "fetch-stock-level",
      async (): Promise<StockLevel> => {
        /**
         * In your app, replace this with a real DB call, e.g.:
         *
         * const stock = await prisma.stock.findFirst({
         *   where: { tenantId, productId, warehouseId },
         *   include: { product: { include: { unit: true } }, warehouse: true },
         * });
         * return { ... };
         */
        return {
          productId,
          warehouseId,
          tenantId,
          currentQty: 0,       // replace with real value
          reorderPoint: 0,     // replace with real value
          reorderQty: 0,       // replace with real value
          productName: "",     // replace with real value
          sku: "",             // replace with real value
          unit: "pcs",         // replace with real value
          warehouseName: "",   // replace with real value
        };
      }
    );

    const isNowBelowReorder = stockLevel.currentQty <= stockLevel.reorderPoint;

    // ── Step 2: Upsert a low-stock alert if below reorder point ─────────────
    const alertResult = await step.run(
      "upsert-low-stock-alert",
      async (): Promise<AlertUpsertResult> => {
        if (!isNowBelowReorder) {
          /**
           * If the product is now above reorder point, resolve any existing alert:
           *
           * await prisma.stockAlert.updateMany({
           *   where: { tenantId, productId, warehouseId, type: "LOW_STOCK", resolvedAt: null },
           *   data: { resolvedAt: new Date(), resolvedQty: stockLevel.currentQty },
           * });
           */
          return {
            alertId: null,
            isNew: false,
            wasBelowReorder: false,
            isNowBelowReorder: false,
            currentQty: stockLevel.currentQty,
            reorderPoint: stockLevel.reorderPoint,
          };
        }

        /**
         * Upsert alert — only create a new one if none is active:
         *
         * const existing = await prisma.stockAlert.findFirst({
         *   where: { tenantId, productId, warehouseId, type: "LOW_STOCK", resolvedAt: null },
         * });
         *
         * if (existing) {
         *   await prisma.stockAlert.update({
         *     where: { id: existing.id },
         *     data: { currentQty: stockLevel.currentQty, updatedAt: new Date() },
         *   });
         *   return { alertId: existing.id, isNew: false, isNowBelowReorder: true, ... };
         * }
         *
         * const alert = await prisma.stockAlert.create({ data: { ... } });
         * return { alertId: alert.id, isNew: true, ... };
         */
        return {
          alertId: null,
          isNew: true,
          wasBelowReorder: false,
          isNowBelowReorder: true,
          currentQty: stockLevel.currentQty,
          reorderPoint: stockLevel.reorderPoint,
        };
      }
    );

    // ── Step 3: Send notifications (only on new alerts to avoid spam) ────────
    if (alertResult.isNew && alertResult.isNowBelowReorder) {
      await step.run("send-low-stock-notification", async () => {
        /**
         * Fetch tenant managers/owners to notify, then send email:
         *
         * const recipients = await prisma.tenantUser.findMany({
         *   where: { tenantId, role: { in: ["OWNER", "MANAGER"] }, isActive: true },
         *   include: { user: true },
         * });
         *
         * const { resend, FROM_EMAIL, LowStockAlertEmail } = await import("@ims/emails");
         * const { render } = await import("@react-email/render");
         *
         * await resend.emails.send({
         *   from: FROM_EMAIL,
         *   to: recipients.map(r => r.user.email),
         *   subject: `⚠️ Low Stock Alert — ${stockLevel.productName}`,
         *   html: render(LowStockAlertEmail({ ... })),
         * });
         */
        logger.info("Low-stock notification sent", {
          tenantId,
          productId,
          currentQty: stockLevel.currentQty,
          reorderPoint: stockLevel.reorderPoint,
        });
        return { notified: true };
      });
    }

    return {
      success: true,
      tenantId,
      productId,
      warehouseId,
      isNowBelowReorder,
      alertResult,
    };
  }
);
