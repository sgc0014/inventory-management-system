import { serve } from "inngest/next";
import { inngest, checkLowStockJob, checkExpiryJob, sendWebhookJob, syncStockAlertsJob } from "@ims/jobs";

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [checkLowStockJob, checkExpiryJob, sendWebhookJob, syncStockAlertsJob],
});
