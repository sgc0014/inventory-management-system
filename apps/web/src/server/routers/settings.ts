import { z } from "zod";
import { router, protectedProcedure, requireRole } from "../trpc";
import { TRPCError } from "@trpc/server";
import { createHash, randomBytes } from "crypto";

export const settingsRouter = router({
  getTenant: protectedProcedure.query(async ({ ctx }) => {
    const tenant = await ctx.prisma.tenant.findUnique({
      where: { id: ctx.tenantId },
      select: {
        id: true,
        name: true,
        slug: true,
        plan: true,
        logoUrl: true,
        primaryColor: true,
        timezone: true,
        currency: true,
        maxWarehouses: true,
        maxUsers: true,
        maxSkus: true,
        apiAccess: true,
        advancedReports: true,
        trialEndsAt: true,
        createdAt: true,
        domains: { select: { id: true, domain: true, status: true } },
      },
    });
    if (!tenant) throw new TRPCError({ code: "NOT_FOUND" });
    return tenant;
  }),

  updateTenant: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1).optional(),
        logoUrl: z.string().url().optional(),
        primaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
        timezone: z.string().optional(),
        currency: z.string().length(3).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER"]);

      return ctx.prisma.tenant.update({
        where: { id: ctx.tenantId },
        data: input,
      });
    }),

  getApiKeys: protectedProcedure.query(async ({ ctx }) => {
    requireRole(ctx, ["OWNER", "MANAGER"]);

    return ctx.prisma.apiKey.findMany({
      where: { tenantId: ctx.tenantId, isActive: true },
      select: {
        id: true,
        name: true,
        keyPrefix: true,
        scopes: true,
        lastUsedAt: true,
        expiresAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    });
  }),

  createApiKey: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1),
        scopes: z.array(z.string()).min(1),
        expiresAt: z.date().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER"]);

      const tenant = await ctx.prisma.tenant.findUnique({
        where: { id: ctx.tenantId },
        select: { apiAccess: true },
      });
      if (!tenant?.apiAccess) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "API access not enabled for your plan",
        });
      }

      const rawKey = `ims_${randomBytes(32).toString("hex")}`;
      const keyHash = createHash("sha256").update(rawKey).digest("hex");
      const keyPrefix = rawKey.substring(0, 12);

      const apiKey = await ctx.prisma.apiKey.create({
        data: {
          tenantId: ctx.tenantId,
          name: input.name,
          keyHash,
          keyPrefix,
          scopes: input.scopes,
          expiresAt: input.expiresAt,
        },
        select: {
          id: true,
          name: true,
          keyPrefix: true,
          scopes: true,
          expiresAt: true,
          createdAt: true,
        },
      });

      // Return the raw key ONLY on creation — never stored again
      return { ...apiKey, rawKey };
    }),

  revokeApiKey: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER"]);

      return ctx.prisma.apiKey.update({
        where: { id: input.id, tenantId: ctx.tenantId },
        data: { isActive: false },
      });
    }),

  getWebhooks: protectedProcedure.query(async ({ ctx }) => {
    requireRole(ctx, ["OWNER", "MANAGER"]);

    return ctx.prisma.webhook.findMany({
      where: { tenantId: ctx.tenantId },
      select: {
        id: true,
        name: true,
        url: true,
        events: true,
        isActive: true,
        lastTriggeredAt: true,
        failCount: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    });
  }),

  createWebhook: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1),
        url: z.string().url(),
        events: z.array(z.string()).min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER"]);

      const secret = randomBytes(32).toString("hex");

      return ctx.prisma.webhook.create({
        data: {
          tenantId: ctx.tenantId,
          name: input.name,
          url: input.url,
          events: input.events,
          secret,
        },
        select: {
          id: true,
          name: true,
          url: true,
          events: true,
          isActive: true,
          secret: true,
          createdAt: true,
        },
      });
    }),

  updateWebhook: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        name: z.string().min(1).optional(),
        url: z.string().url().optional(),
        events: z.array(z.string()).min(1).optional(),
        isActive: z.boolean().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER"]);
      const { id, ...data } = input;

      return ctx.prisma.webhook.update({
        where: { id, tenantId: ctx.tenantId },
        data,
      });
    }),

  deleteWebhook: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER"]);

      return ctx.prisma.webhook.delete({
        where: { id: input.id, tenantId: ctx.tenantId },
      });
    }),

  testWebhook: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER"]);

      const webhook = await ctx.prisma.webhook.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId },
      });
      if (!webhook) throw new TRPCError({ code: "NOT_FOUND" });

      const payload = {
        event: "webhook.test",
        tenantId: ctx.tenantId,
        timestamp: new Date().toISOString(),
        data: { message: "This is a test webhook delivery" },
      };

      try {
        const response = await fetch(webhook.url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-IMS-Webhook-Secret": webhook.secret,
            "X-IMS-Event": "webhook.test",
          },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(10_000),
        });

        await ctx.prisma.webhookLog.create({
          data: {
            webhookId: webhook.id,
            tenantId: ctx.tenantId,
            event: "webhook.test",
            payload,
            statusCode: response.status,
            success: response.ok,
            response: response.ok ? "OK" : await response.text().catch(() => ""),
          },
        });

        return { success: response.ok, statusCode: response.status };
      } catch (err) {
        await ctx.prisma.webhookLog.create({
          data: {
            webhookId: webhook.id,
            tenantId: ctx.tenantId,
            event: "webhook.test",
            payload,
            success: false,
            response: String(err),
          },
        });
        return { success: false, error: String(err) };
      }
    }),
});
