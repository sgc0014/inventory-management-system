import { inngest } from "../client";
import { createHmac } from "crypto";

/**
 * Delivers a webhook event to a subscriber's endpoint.
 * Signs the payload using HMAC-SHA256 (Stripe-style).
 * Inngest handles retries with exponential backoff (up to 5 attempts).
 */

interface WebhookFiredEvent {
  webhookId: string;
  url: string;
  secret: string;
  payload: Record<string, unknown>;
  tenantId: string;
}

interface DeliveryResult {
  statusCode: number;
  success: boolean;
  body: string;
  durationMs: number;
}

interface LogRecord {
  webhookId: string;
  tenantId: string;
  attemptNum: number;
  statusCode: number;
  success: boolean;
  responseBody: string;
  durationMs: number;
  deliveredAt: string;
}

export const sendWebhookJob = inngest.createFunction(
  {
    id: "send-webhook",
    name: "Send Webhook Event",
    retries: 5,
    // Concurrency limit per webhook URL to avoid overwhelming a single endpoint
    concurrency: {
      limit: 10,
      key: "event.data.webhookId",
    },
  },
  { event: "webhook/event.fired" },
  async ({ event, step, attempt, logger }) => {
    const { webhookId, url, secret, payload, tenantId } =
      event.data as WebhookFiredEvent;

    logger.info("Delivering webhook", {
      webhookId,
      tenantId,
      url,
      attempt,
      eventType: payload["event"],
    });

    // ── Step 1: Send the HTTP request ────────────────────────────────────────
    const result = await step.run(
      "send-http-request",
      async (): Promise<DeliveryResult> => {
        const body = JSON.stringify(payload);
        const timestamp = Date.now().toString();

        // HMAC-SHA256 signature: "t=<timestamp>,v1=<hex>"
        // Consumers verify: HMAC-SHA256(secret, `${timestamp}.${body}`)
        const signature = createHmac("sha256", secret)
          .update(`${timestamp}.${body}`)
          .digest("hex");

        const startMs = Date.now();

        let response: Response;
        try {
          response = await fetch(url, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-IMS-Signature": `t=${timestamp},v1=${signature}`,
              "X-IMS-Event": (payload["event"] as string | undefined) ?? "unknown",
              "X-IMS-Delivery-Id": event.id ?? "",
              "X-IMS-Tenant": tenantId,
              "User-Agent": "IMS-Webhooks/1.0",
            },
            body,
            signal: AbortSignal.timeout(10_000), // 10-second timeout
          });
        } catch (err) {
          const durationMs = Date.now() - startMs;
          const message = err instanceof Error ? err.message : String(err);
          logger.warn("Webhook fetch failed", { webhookId, url, error: message });
          // Return a synthetic 0 status so the log step captures it,
          // then re-throw so Inngest retries.
          return { statusCode: 0, success: false, body: message, durationMs };
        }

        const durationMs = Date.now() - startMs;
        const responseBody = await response.text().catch(() => "");

        return {
          statusCode: response.status,
          success: response.ok,
          body: responseBody.slice(0, 1024), // cap log payload at 1 KB
          durationMs,
        };
      }
    );

    // ── Step 2: Persist the delivery attempt log ─────────────────────────────
    const logRecord = await step.run(
      "log-delivery-attempt",
      async (): Promise<LogRecord> => {
        const record: LogRecord = {
          webhookId,
          tenantId,
          attemptNum: attempt + 1,
          statusCode: result.statusCode,
          success: result.success,
          responseBody: result.body,
          durationMs: result.durationMs,
          deliveredAt: new Date().toISOString(),
        };

        /**
         * Replace with your DB write, e.g.:
         *
         * await prisma.webhookDelivery.create({
         *   data: {
         *     webhookId,
         *     tenantId,
         *     attemptNum: attempt + 1,
         *     statusCode: result.statusCode,
         *     success: result.success,
         *     responseBody: result.body,
         *     durationMs: result.durationMs,
         *     deliveredAt: new Date(),
         *     inngestEventId: event.id,
         *   },
         * });
         */
        logger.info("Delivery attempt logged", record);
        return record;
      }
    );

    // ── Step 3: Mark webhook as failed after all retries exhausted ───────────
    if (!result.success) {
      if (attempt >= 4) {
        // All 5 attempts exhausted — mark webhook as failing in DB
        await step.run("mark-webhook-failing", async () => {
          /**
           * await prisma.webhook.update({
           *   where: { id: webhookId },
           *   data: {
           *     consecutiveFailures: { increment: 1 },
           *     lastFailedAt: new Date(),
           *     // Disable after e.g. 3 consecutive failure runs
           *   },
           * });
           */
          logger.error("Webhook delivery exhausted all retries", {
            webhookId,
            tenantId,
            url,
            lastStatusCode: result.statusCode,
          });
          return { marked: true };
        });
      }

      // Throw so Inngest retries with exponential backoff
      throw new Error(
        `Webhook delivery failed after attempt ${attempt + 1}: HTTP ${result.statusCode}`
      );
    }

    // ── Success: reset consecutive failure counter ───────────────────────────
    await step.run("mark-webhook-success", async () => {
      /**
       * await prisma.webhook.update({
       *   where: { id: webhookId },
       *   data: { consecutiveFailures: 0, lastSucceededAt: new Date() },
       * });
       */
      return { cleared: true };
    });

    return {
      success: true,
      webhookId,
      tenantId,
      statusCode: result.statusCode,
      durationMs: result.durationMs,
      attemptNum: logRecord.attemptNum,
    };
  }
);
