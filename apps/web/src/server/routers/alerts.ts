import { z } from "zod";
import { router, protectedProcedure } from "../trpc";
import { TRPCError } from "@trpc/server";
import { pusherServer, CHANNELS, EVENTS } from "@/lib/pusher";

export const alertsRouter = router({
  list: protectedProcedure
    .input(
      z.object({
        type: z
          .enum([
            "LOW_STOCK",
            "OUT_OF_STOCK",
            "EXPIRY",
            "REORDER",
            "OVERDUE_PO",
            "OVERDUE_TRANSFER",
            "PENDING_ADJUSTMENT",
          ])
          .optional(),
        status: z.enum(["ACTIVE", "SNOOZED", "RESOLVED"]).optional().default("ACTIVE"),
        page: z.number().int().min(1).default(1),
        pageSize: z.number().int().min(1).max(100).default(50),
      })
    )
    .query(async ({ ctx, input }) => {
      const { page, pageSize, type, status } = input;
      const skip = (page - 1) * pageSize;

      const where: Record<string, unknown> = { tenantId: ctx.tenantId };
      if (type) where["type"] = type;
      if (status) where["status"] = status;

      // For snoozed, filter out alerts whose snooze has expired
      if (status === "SNOOZED") {
        where["snoozedUntil"] = { gt: new Date() };
      }

      const [total, alerts] = await Promise.all([
        ctx.prisma.alert.count({ where }),
        ctx.prisma.alert.findMany({
          where,
          skip,
          take: pageSize,
          include: {
            product: { select: { id: true, name: true, sku: true } },
            warehouse: { select: { id: true, name: true } },
          },
          orderBy: { createdAt: "desc" },
        }),
      ]);

      return { items: alerts, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
    }),

  acknowledge: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const alert = await ctx.prisma.alert.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId },
      });
      if (!alert) throw new TRPCError({ code: "NOT_FOUND" });

      // Acknowledge = still ACTIVE but noted (no status change)
      return { success: true, alertId: alert.id };
    }),

  snooze: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        durationMinutes: z.number().int().positive(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const alert = await ctx.prisma.alert.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId },
      });
      if (!alert) throw new TRPCError({ code: "NOT_FOUND" });
      if (alert.status === "RESOLVED") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Cannot snooze a resolved alert" });
      }

      const snoozedUntil = new Date(Date.now() + input.durationMinutes * 60 * 1000);

      return ctx.prisma.alert.update({
        where: { id: input.id },
        data: { status: "SNOOZED", snoozedUntil },
      });
    }),

  resolve: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        resolvedNote: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const alert = await ctx.prisma.alert.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId },
      });
      if (!alert) throw new TRPCError({ code: "NOT_FOUND" });
      if (alert.status === "RESOLVED") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Alert is already resolved" });
      }

      const resolved = await ctx.prisma.alert.update({
        where: { id: input.id },
        data: {
          status: "RESOLVED",
          resolvedAt: new Date(),
          resolvedBy: ctx.userId,
          resolvedNote: input.resolvedNote,
        },
      });

      await pusherServer
        .trigger(CHANNELS.tenantAlerts(ctx.tenantId), EVENTS.ALERT_RESOLVED, {
          alertId: alert.id,
          type: alert.type,
        })
        .catch(() => {});

      return resolved;
    }),

  getHistory: protectedProcedure
    .input(
      z.object({
        page: z.number().int().min(1).default(1),
        pageSize: z.number().int().min(1).max(100).default(25),
        type: z
          .enum([
            "LOW_STOCK",
            "OUT_OF_STOCK",
            "EXPIRY",
            "REORDER",
            "OVERDUE_PO",
            "OVERDUE_TRANSFER",
            "PENDING_ADJUSTMENT",
          ])
          .optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const { page, pageSize, type } = input;
      const skip = (page - 1) * pageSize;

      const where: Record<string, unknown> = {
        tenantId: ctx.tenantId,
        status: "RESOLVED",
      };
      if (type) where["type"] = type;

      const [total, alerts] = await Promise.all([
        ctx.prisma.alert.count({ where }),
        ctx.prisma.alert.findMany({
          where,
          skip,
          take: pageSize,
          include: {
            product: { select: { id: true, name: true, sku: true } },
            warehouse: { select: { id: true, name: true } },
          },
          orderBy: { resolvedAt: "desc" },
        }),
      ]);

      return { items: alerts, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
    }),
});
