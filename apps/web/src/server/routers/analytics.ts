import { z } from "zod";
import { router, protectedProcedure } from "../trpc";
import { redis, CACHE_KEYS, CACHE_TTL } from "@/lib/redis";
import { subDays, format, startOfDay } from "date-fns";

export const analyticsRouter = router({
  getDashboardKPIs: protectedProcedure.query(async ({ ctx }) => {
    const cacheKey = CACHE_KEYS.dashboardKPIs(ctx.tenantId);
    const cached = await redis.get(cacheKey).catch(() => null);
    if (cached) return JSON.parse(cached);

    const now = new Date();
    const thirtyDaysOut = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const [
      totalSKUs,
      stockValueAgg,
      lowStockCount,
      openPOsAgg,
      inTransitTransfers,
      stockouts,
      expiringWithin30Days,
      pendingApprovals,
    ] = await Promise.all([
      ctx.prisma.product.count({ where: { tenantId: ctx.tenantId, isActive: true, deletedAt: null } }),
      ctx.prisma.stockLevel.aggregate({
        where: { tenantId: ctx.tenantId },
        _sum: { qtyOnHand: true },
      }),
      // Compute low stock count by fetching and filtering (Prisma can't do cross-field comparisons)
      ctx.prisma.stockLevel.findMany({
        where: { tenantId: ctx.tenantId },
        include: { product: { select: { reorderPoint: true, isActive: true } } },
      }).then((levels) =>
        levels.filter(
          (l) => l.product.isActive && Number(l.product.reorderPoint) > 0 && Number(l.qtyOnHand) <= Number(l.product.reorderPoint)
        ).length
      ),
      Promise.all([
        ctx.prisma.purchaseOrder.aggregate({
          where: {
            tenantId: ctx.tenantId,
            status: { in: ["SENT", "CONFIRMED", "PARTIAL"] },
            deletedAt: null,
          },
          _sum: { total: true },
          _count: { _all: true },
        }),
      ]).then(([r]) => r),
      ctx.prisma.stockTransfer.count({
        where: { tenantId: ctx.tenantId, status: "IN_TRANSIT", deletedAt: null },
      }),
      ctx.prisma.stockLevel.count({
        where: { tenantId: ctx.tenantId, qtyOnHand: { lte: 0 } },
      }),
      ctx.prisma.batch.count({
        where: {
          tenantId: ctx.tenantId,
          qtyRemaining: { gt: 0 },
          expiryDate: { lte: thirtyDaysOut, gte: now },
        },
      }),
      ctx.prisma.stocktake.count({
        where: { tenantId: ctx.tenantId, status: "IN_PROGRESS" },
      }),
    ]);

    const kpis = {
      totalSKUs,
      totalOnHandValue: Number(stockValueAgg._sum.qtyOnHand ?? 0),
      lowStockCount: typeof lowStockCount === "number" ? lowStockCount : 0,
      openPOsValue: Number(openPOsAgg._sum.total ?? 0),
      openPOsCount: openPOsAgg._count._all,
      inTransitTransfers,
      stockouts,
      expiringWithin30Days,
      pendingApprovals,
    };

    await redis.setex(cacheKey, CACHE_TTL.dashboardKPIs, JSON.stringify(kpis)).catch(() => {});

    return kpis;
  }),

  getMovementTrend: protectedProcedure
    .input(
      z.object({
        days: z.number().int().min(7).max(90).default(30),
      })
    )
    .query(async ({ ctx, input }) => {
      const startDate = subDays(new Date(), input.days);

      const movements = await ctx.prisma.stockMovement.findMany({
        where: {
          tenantId: ctx.tenantId,
          createdAt: { gte: startDate },
          type: { in: ["RECEIVE", "ISSUE"] },
        },
        select: { type: true, qty: true, createdAt: true },
        orderBy: { createdAt: "asc" },
      });

      // Group by day
      const byDay = new Map<
        string,
        { date: string; receives: number; issues: number }
      >();

      for (let i = 0; i <= input.days; i++) {
        const date = format(subDays(new Date(), input.days - i), "yyyy-MM-dd");
        byDay.set(date, { date, receives: 0, issues: 0 });
      }

      for (const m of movements) {
        const date = format(startOfDay(m.createdAt), "yyyy-MM-dd");
        const entry = byDay.get(date);
        if (!entry) continue;
        if (m.type === "RECEIVE") entry.receives += Number(m.qty);
        else if (m.type === "ISSUE") entry.issues += Number(m.qty);
      }

      return Array.from(byDay.values());
    }),

  getTopMovingProducts: protectedProcedure
    .input(
      z.object({
        days: z.number().int().min(7).max(90).default(30),
        limit: z.number().int().min(1).max(20).default(10),
      })
    )
    .query(async ({ ctx, input }) => {
      const startDate = subDays(new Date(), input.days);

      const movements = await ctx.prisma.stockMovement.groupBy({
        by: ["productId"],
        where: {
          tenantId: ctx.tenantId,
          createdAt: { gte: startDate },
        },
        _count: { id: true },
        _sum: { qty: true },
        orderBy: { _count: { id: "desc" } },
        take: input.limit,
      });

      const productIds = movements.map((m) => m.productId);
      const products = await ctx.prisma.product.findMany({
        where: { id: { in: productIds } },
        select: { id: true, name: true, sku: true },
      });

      const productMap = new Map(products.map((p) => [p.id, p]));

      return movements.map((m) => ({
        product: productMap.get(m.productId),
        movementCount: m._count.id,
        totalQty: Number(m._sum.qty ?? 0),
      }));
    }),

  getValuationHistory: protectedProcedure
    .input(
      z.object({
        days: z.number().int().min(7).max(90).default(90),
      })
    )
    .query(async ({ ctx, input }) => {
      const startDate = subDays(new Date(), input.days);

      // Get daily movement totals (receives add value, issues remove value)
      const movements = await ctx.prisma.stockMovement.findMany({
        where: {
          tenantId: ctx.tenantId,
          createdAt: { gte: startDate },
        },
        select: { type: true, totalCost: true, createdAt: true },
        orderBy: { createdAt: "asc" },
      });

      const dailyDelta = new Map<string, number>();
      for (let i = 0; i <= input.days; i++) {
        const date = format(subDays(new Date(), input.days - i), "yyyy-MM-dd");
        dailyDelta.set(date, 0);
      }

      for (const m of movements) {
        const date = format(startOfDay(m.createdAt), "yyyy-MM-dd");
        const cost = Number(m.totalCost);
        const delta = ["RECEIVE", "OPENING", "TRANSFER_IN", "ADJUST"].includes(m.type)
          ? cost
          : -cost;
        dailyDelta.set(date, (dailyDelta.get(date) ?? 0) + delta);
      }

      // Compute running total starting from current stock value
      const currentValue = await ctx.prisma.stockLevel.aggregate({
        where: { tenantId: ctx.tenantId },
        _sum: { qtyOnHand: true },
      });

      let runningValue = Number(currentValue._sum.qtyOnHand ?? 0);
      const entries = Array.from(dailyDelta.entries()).reverse();
      const result: { date: string; value: number }[] = [];

      for (const [date, delta] of entries) {
        result.unshift({ date, value: Math.max(0, runningValue) });
        runningValue -= delta;
      }

      return result;
    }),

  getWarehouseUtilization: protectedProcedure.query(async ({ ctx }) => {
    const warehouses = await ctx.prisma.warehouse.findMany({
      where: { tenantId: ctx.tenantId, deletedAt: null, isActive: true },
      include: {
        stockLevels: {
          select: { qtyOnHand: true },
        },
        _count: { select: { stockLevels: true, locations: true } },
      },
    });

    return warehouses.map((w) => ({
      id: w.id,
      name: w.name,
      code: w.code,
      type: w.type,
      totalSKUs: w._count.stockLevels,
      locationCount: w._count.locations,
      totalOnHand: w.stockLevels.reduce((acc, s) => acc + Number(s.qtyOnHand), 0),
    }));
  }),

  getABCClassification: protectedProcedure
    .input(
      z.object({
        days: z.number().int().min(30).max(365).default(90),
      })
    )
    .query(async ({ ctx, input }) => {
      const startDate = subDays(new Date(), input.days);

      const movementValues = await ctx.prisma.stockMovement.groupBy({
        by: ["productId"],
        where: {
          tenantId: ctx.tenantId,
          createdAt: { gte: startDate },
          type: { in: ["ISSUE", "RECEIVE"] },
        },
        _sum: { totalCost: true },
        orderBy: { _sum: { totalCost: "desc" } },
      });

      const totalValue = movementValues.reduce(
        (acc, m) => acc + Number(m._sum.totalCost ?? 0),
        0
      );

      const productIds = movementValues.map((m) => m.productId);
      const products = await ctx.prisma.product.findMany({
        where: { id: { in: productIds } },
        select: { id: true, name: true, sku: true },
      });
      const productMap = new Map(products.map((p) => [p.id, p]));

      let cumulativeValue = 0;
      return movementValues.map((m) => {
        const value = Number(m._sum.totalCost ?? 0);
        cumulativeValue += value;
        const cumulativePercent = totalValue > 0 ? (cumulativeValue / totalValue) * 100 : 0;
        const classification =
          cumulativePercent <= 80 ? "A" : cumulativePercent <= 95 ? "B" : "C";

        return {
          product: productMap.get(m.productId),
          value,
          cumulativePercent,
          classification,
        };
      });
    }),
});
