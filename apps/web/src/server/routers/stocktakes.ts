import { z } from "zod";
import { router, protectedProcedure, requireRole } from "../trpc";
import { TRPCError } from "@trpc/server";
import { StockMovementService } from "../services/StockMovementService";

export const stocktakesRouter = router({
  list: protectedProcedure
    .input(
      z.object({
        page: z.number().int().min(1).default(1),
        pageSize: z.number().int().min(1).max(100).default(25),
        status: z.enum(["DRAFT", "IN_PROGRESS", "COMPLETED", "CANCELLED"]).optional(),
        warehouseId: z.string().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const { page, pageSize, status, warehouseId } = input;
      const skip = (page - 1) * pageSize;

      const where: Record<string, unknown> = { tenantId: ctx.tenantId };
      if (status) where["status"] = status;
      if (warehouseId) where["warehouseId"] = warehouseId;

      const [total, stocktakes] = await Promise.all([
        ctx.prisma.stocktake.count({ where }),
        ctx.prisma.stocktake.findMany({
          where,
          skip,
          take: pageSize,
          include: {
            warehouse: { select: { id: true, name: true } },
            _count: { select: { items: true } },
          },
          orderBy: { createdAt: "desc" },
        }),
      ]);

      return { items: stocktakes, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
    }),

  get: protectedProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      const stocktake = await ctx.prisma.stocktake.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId },
        include: {
          warehouse: true,
          items: {
            include: {
              product: { select: { id: true, name: true, sku: true } },
              variant: { select: { id: true, name: true, sku: true } },
              location: { select: { id: true, aisle: true, bin: true } },
            },
          },
        },
      });
      if (!stocktake) throw new TRPCError({ code: "NOT_FOUND" });
      return stocktake;
    }),

  create: protectedProcedure
    .input(
      z.object({
        warehouseId: z.string(),
        reference: z.string().optional(),
        blindCount: z.boolean().default(false),
        notes: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER", "MANAGER"]);

      // Snapshot current stock levels as expected quantities
      const stockLevels = await ctx.prisma.stockLevel.findMany({
        where: { tenantId: ctx.tenantId, warehouseId: input.warehouseId },
        include: { product: { select: { isActive: true } } },
      });

      const activeStockLevels = stockLevels.filter((s) => s.product.isActive);

      const stocktake = await ctx.prisma.stocktake.create({
        data: {
          tenantId: ctx.tenantId,
          warehouseId: input.warehouseId,
          reference: input.reference,
          blindCount: input.blindCount,
          notes: input.notes,
          items: {
            create: activeStockLevels.map((s) => ({
              tenantId: ctx.tenantId,
              productId: s.productId,
              variantId: s.variantId,
              locationId: s.locationId,
              qtyExpected: s.qtyOnHand,
              unitCost: 0,
            })),
          },
        },
        include: { items: true },
      });

      return stocktake;
    }),

  start: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER", "MANAGER"]);

      const stocktake = await ctx.prisma.stocktake.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId },
      });
      if (!stocktake) throw new TRPCError({ code: "NOT_FOUND" });
      if (stocktake.status !== "DRAFT") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Stocktake must be in DRAFT to start" });
      }

      return ctx.prisma.stocktake.update({
        where: { id: input.id },
        data: { status: "IN_PROGRESS", startedAt: new Date(), countedBy: ctx.userId },
      });
    }),

  submitCounts: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        counts: z.array(
          z.object({
            itemId: z.string(),
            qtyCounted: z.number().min(0),
            notes: z.string().optional(),
          })
        ),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const stocktake = await ctx.prisma.stocktake.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId },
      });
      if (!stocktake) throw new TRPCError({ code: "NOT_FOUND" });
      if (stocktake.status !== "IN_PROGRESS") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Stocktake must be IN_PROGRESS to submit counts" });
      }

      await Promise.all(
        input.counts.map(async (count) => {
          const item = await ctx.prisma.stocktakeItem.findFirst({
            where: { id: count.itemId, stocktakeId: input.id },
          });
          if (!item) return;

          const variance = count.qtyCounted - Number(item.qtyExpected);

          await ctx.prisma.stocktakeItem.update({
            where: { id: count.itemId },
            data: {
              qtyCounted: count.qtyCounted,
              variance,
              notes: count.notes,
            },
          });
        })
      );

      return { success: true };
    }),

  review: protectedProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      const stocktake = await ctx.prisma.stocktake.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId },
        include: {
          items: {
            include: {
              product: { select: { id: true, name: true, sku: true } },
              variant: { select: { id: true, name: true, sku: true } },
            },
          },
          warehouse: { select: { id: true, name: true } },
        },
      });
      if (!stocktake) throw new TRPCError({ code: "NOT_FOUND" });

      const varianceReport = stocktake.items
        .filter((item) => item.qtyCounted !== null)
        .map((item) => ({
          id: item.id,
          product: item.product,
          variant: item.variant,
          qtyExpected: Number(item.qtyExpected),
          qtyCounted: Number(item.qtyCounted),
          variance: Number(item.variance ?? 0),
          varianceValue: Number(item.variance ?? 0) * Number(item.unitCost),
          notes: item.notes,
        }));

      const totalVarianceValue = varianceReport.reduce((acc, r) => acc + r.varianceValue, 0);
      const totalPositiveVariance = varianceReport.filter((r) => r.variance > 0).length;
      const totalNegativeVariance = varianceReport.filter((r) => r.variance < 0).length;

      return {
        stocktake,
        varianceReport,
        summary: {
          totalItems: varianceReport.length,
          itemsWithVariance: varianceReport.filter((r) => r.variance !== 0).length,
          totalPositiveVariance,
          totalNegativeVariance,
          totalVarianceValue,
        },
      };
    }),

  approve: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER", "MANAGER"]);

      const stocktake = await ctx.prisma.stocktake.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId },
        include: { items: true, warehouse: true },
      });
      if (!stocktake) throw new TRPCError({ code: "NOT_FOUND" });
      if (stocktake.status !== "IN_PROGRESS") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Stocktake must be IN_PROGRESS to approve" });
      }

      let totalVarianceValue = 0;

      // Post variance adjustments as ADJUST movements
      for (const item of stocktake.items) {
        if (item.qtyCounted === null) continue;
        const variance = Number(item.qtyCounted) - Number(item.qtyExpected);
        if (variance === 0) continue;

        totalVarianceValue += variance * Number(item.unitCost);

        await StockMovementService.createMovement({
          tenantId: ctx.tenantId,
          productId: item.productId,
          variantId: item.variantId ?? undefined,
          warehouseId: stocktake.warehouseId,
          locationId: item.locationId ?? undefined,
          type: "ADJUST",
          qty: variance,
          unitCost: Number(item.unitCost),
          referenceId: stocktake.id,
          referenceType: "Stocktake",
          notes: `Stocktake adjustment: ${stocktake.reference ?? stocktake.id}`,
          createdBy: ctx.userId,
        });
      }

      return ctx.prisma.stocktake.update({
        where: { id: input.id },
        data: {
          status: "COMPLETED",
          completedAt: new Date(),
          varianceTotal: totalVarianceValue,
        },
      });
    }),

  cancel: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER", "MANAGER"]);

      const stocktake = await ctx.prisma.stocktake.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId },
      });
      if (!stocktake) throw new TRPCError({ code: "NOT_FOUND" });
      if (stocktake.status !== "DRAFT") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Only DRAFT stocktakes can be cancelled" });
      }

      return ctx.prisma.stocktake.update({
        where: { id: input.id },
        data: { status: "CANCELLED" },
      });
    }),
});
