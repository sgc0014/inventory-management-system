import { inngest } from "../client";

/**
 * Daily cron job at 08:00 UTC.
 * Scans all active tenant batches expiring within 30 days,
 * upserts expiry alerts per batch, and sends digest emails per tenant.
 */

interface ExpiringBatch {
  tenantId: string;
  tenantName: string;
  batchId: string;
  batchNumber: string;
  productId: string;
  productName: string;
  sku: string;
  unit: string;
  qty: number;
  warehouseId: string;
  warehouseName: string;
  expiryDate: string; // ISO string
  daysUntilExpiry: number;
}

interface AlertRecord {
  tenantId: string;
  batchId: string;
  alertId: string;
  isNew: boolean;
}

interface TenantDigest {
  tenantId: string;
  tenantName: string;
  batches: ExpiringBatch[];
  recipientEmails: Array<{ email: string; name: string }>;
}

export const checkExpiryJob = inngest.createFunction(
  {
    id: "check-expiry-daily",
    name: "Daily Expiry Check",
  },
  { cron: "0 8 * * *" },
  async ({ step, logger }) => {
    const runAt = new Date().toISOString();
    logger.info("Starting daily expiry check", { runAt });

    // ── Step 1: Fetch all batches expiring within 30 days ───────────────────
    const { thresholdDate, expiringBatches } = await step.run(
      "fetch-expiring-batches",
      async (): Promise<{ thresholdDate: string; expiringBatches: ExpiringBatch[] }> => {
        const threshold = new Date();
        threshold.setDate(threshold.getDate() + 30);
        const thresholdDate = threshold.toISOString();

        /**
         * Replace with your real DB query, e.g.:
         *
         * const batches = await prisma.batch.findMany({
         *   where: {
         *     expiryDate: { lte: threshold },
         *     qty: { gt: 0 },
         *     isActive: true,
         *   },
         *   include: {
         *     product: { include: { unit: true } },
         *     warehouse: true,
         *     tenant: true,
         *   },
         *   orderBy: { expiryDate: "asc" },
         * });
         *
         * return batches.map(b => ({
         *   tenantId: b.tenantId,
         *   tenantName: b.tenant.name,
         *   batchId: b.id,
         *   batchNumber: b.batchNumber,
         *   productId: b.productId,
         *   productName: b.product.name,
         *   sku: b.product.sku,
         *   unit: b.product.unit?.symbol ?? "pcs",
         *   qty: b.qty,
         *   warehouseId: b.warehouseId,
         *   warehouseName: b.warehouse.name,
         *   expiryDate: b.expiryDate.toISOString(),
         *   daysUntilExpiry: Math.ceil((b.expiryDate.getTime() - Date.now()) / 86400000),
         * }));
         */
        return { thresholdDate, expiringBatches: [] };
      }
    );

    if (expiringBatches.length === 0) {
      logger.info("No expiring batches found", { thresholdDate });
      return { success: true, batchesProcessed: 0, alertsCreated: 0, emailsSent: 0 };
    }

    logger.info("Found expiring batches", { count: expiringBatches.length, thresholdDate });

    // ── Step 2: Upsert expiry alerts for each batch ──────────────────────────
    const alertRecords = await step.run(
      "upsert-expiry-alerts",
      async (): Promise<AlertRecord[]> => {
        const records: AlertRecord[] = [];

        /**
         * For each batch, upsert an expiry alert:
         *
         * for (const batch of expiringBatches) {
         *   const existing = await prisma.stockAlert.findFirst({
         *     where: { tenantId: batch.tenantId, batchId: batch.batchId, type: "EXPIRY", resolvedAt: null },
         *   });
         *
         *   if (existing) {
         *     await prisma.stockAlert.update({
         *       where: { id: existing.id },
         *       data: { daysUntilExpiry: batch.daysUntilExpiry, updatedAt: new Date() },
         *     });
         *     records.push({ tenantId: batch.tenantId, batchId: batch.batchId, alertId: existing.id, isNew: false });
         *   } else {
         *     const alert = await prisma.stockAlert.create({ data: { ...batch, type: "EXPIRY" } });
         *     records.push({ tenantId: batch.tenantId, batchId: batch.batchId, alertId: alert.id, isNew: true });
         *   }
         * }
         */

        // Stub: return one record per batch
        for (const batch of expiringBatches) {
          records.push({
            tenantId: batch.tenantId,
            batchId: batch.batchId,
            alertId: `stub-alert-${batch.batchId}`,
            isNew: true,
          });
        }

        return records;
      }
    );

    const newAlerts = alertRecords.filter((r) => r.isNew);
    logger.info("Alerts upserted", {
      total: alertRecords.length,
      new: newAlerts.length,
      updated: alertRecords.length - newAlerts.length,
    });

    // ── Step 3: Build per-tenant digests ─────────────────────────────────────
    const tenantDigests = await step.run(
      "build-tenant-digests",
      async (): Promise<TenantDigest[]> => {
        // Group batches by tenantId
        const byTenant = new Map<string, ExpiringBatch[]>();
        for (const batch of expiringBatches) {
          const existing = byTenant.get(batch.tenantId) ?? [];
          existing.push(batch);
          byTenant.set(batch.tenantId, existing);
        }

        const digests: TenantDigest[] = [];
        for (const [tenantId, batches] of byTenant) {
          /**
           * Fetch manager/owner emails for this tenant:
           *
           * const users = await prisma.tenantUser.findMany({
           *   where: { tenantId, role: { in: ["OWNER", "MANAGER"] }, isActive: true,
           *            user: { emailVerified: { not: null } } },
           *   include: { user: true },
           * });
           */
          digests.push({
            tenantId,
            tenantName: batches[0]?.tenantName ?? tenantId,
            batches,
            recipientEmails: [], // replace with real user data
          });
        }
        return digests;
      }
    );

    // ── Step 4: Send digest emails per tenant ────────────────────────────────
    const emailResults = await step.run(
      "send-expiry-digest-emails",
      async (): Promise<{ tenantId: string; sent: boolean; recipients: number }[]> => {
        const results: { tenantId: string; sent: boolean; recipients: number }[] = [];

        for (const digest of tenantDigests) {
          if (digest.recipientEmails.length === 0) {
            results.push({ tenantId: digest.tenantId, sent: false, recipients: 0 });
            continue;
          }

          /**
           * Send email using Resend:
           *
           * const { resend, FROM_EMAIL, ExpiryAlertEmail } = await import("@ims/emails");
           * const { render } = await import("@react-email/render");
           *
           * for (const recipient of digest.recipientEmails) {
           *   await resend.emails.send({
           *     from: FROM_EMAIL,
           *     to: recipient.email,
           *     subject: `🗓 Expiry Alert: ${digest.batches.length} batches require attention — ${digest.tenantName}`,
           *     html: render(ExpiryAlertEmail({
           *       tenantName: digest.tenantName,
           *       recipientName: recipient.name,
           *       batches: digest.batches,
           *       dashboardUrl: `${process.env.APP_URL}/${digest.tenantId}/inventory/batches?filter=expiring`,
           *     })),
           *   });
           * }
           */
          logger.info("Expiry digest email sent", {
            tenantId: digest.tenantId,
            batchCount: digest.batches.length,
            recipients: digest.recipientEmails.length,
          });

          results.push({
            tenantId: digest.tenantId,
            sent: true,
            recipients: digest.recipientEmails.length,
          });
        }

        return results;
      }
    );

    const emailsSent = emailResults.filter((r) => r.sent).length;

    return {
      success: true,
      runAt,
      thresholdDate,
      batchesProcessed: expiringBatches.length,
      alertsCreated: newAlerts.length,
      alertsUpdated: alertRecords.length - newAlerts.length,
      tenantDigests: tenantDigests.length,
      emailsSent,
    };
  }
);
