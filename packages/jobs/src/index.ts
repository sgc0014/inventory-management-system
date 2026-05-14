export { inngest } from "./client";
export { checkLowStockJob } from "./jobs/checkLowStock";
export { checkExpiryJob } from "./jobs/checkExpiry";
export { sendWebhookJob } from "./jobs/sendWebhook";
export { syncStockAlertsJob } from "./jobs/syncStockAlerts";

import { checkLowStockJob } from "./jobs/checkLowStock";
import { checkExpiryJob } from "./jobs/checkExpiry";
import { sendWebhookJob } from "./jobs/sendWebhook";
import { syncStockAlertsJob } from "./jobs/syncStockAlerts";

/**
 * All registered Inngest functions.
 * Pass this array to the Inngest serve() handler in your API route:
 *
 * @example
 * // apps/web/app/api/inngest/route.ts
 * import { serve } from "inngest/next";
 * import { inngest, jobs } from "@ims/jobs";
 *
 * export const { GET, POST, PUT } = serve({ client: inngest, functions: jobs });
 */
export const jobs = [
  checkLowStockJob,
  checkExpiryJob,
  sendWebhookJob,
  syncStockAlertsJob,
] as const;
