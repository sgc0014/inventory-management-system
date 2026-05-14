import { z } from "zod";
import { router, protectedProcedure, requireRole } from "../trpc";
import { StockMovementService } from "../services/StockMovementService";

export const stockRouter = router({
  getLevels: protectedProcedure
    .input(
      z.object({
        page: z.number().int().min(1).default(1),
        pageSize: z.number().int().min(1).max(100).default(25),
        warehouseId: z.string().optional(),
        productId: z.string().optional(),
        lowStockOnly: z.boolean().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const { page, pageSize, warehouseId, productId, lowStockOnly } = input;
      const skip = (page - 1) * pageSize;

      const where: Record<string, unknown> = { tenantId: ctx.tenantId };
      if (warehouseId) where["warehouseId"] = warehouseId;
      if (productId) where["productId"] = productId;

      let stockLevels = await ctx.prisma.stockLevel.findMany({
        where,
        skip,
        take: pageSize,
        include: {
          product: {
            select: {
              id: true,
              name: true,
              sku: true,
              reorderPoint: true,
              isActive: true,
            },
          },
          warehouse: { select: { id: true, name: true, code: true } },
          location: { select: { id: true, aisle: true, bay: true, bin: true } },
          variant: { select: { id: true, name: true, sku: true } },
        },
        orderBy: [{ product: { name: "asc" } }],
      });

      if (lowStockOnly) {
        stockLevels = stockLevels.filter(
          (s) => Number(s.qtyOnHand) <= Number(s.product.reorderPoint)
        );
      }

      const total = await ctx.prisma.stockLevel.count({ where });

      return {
        items: stockLevels,
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      };
    }),

  getMovements: protectedProcedure
    .input(
      z.object({
        page: z.number().int().min(1).default(1),
        pageSize: z.number().int().min(1).max(100).default(25),
        productId: z.string().optional(),
        warehouseId: z.string().optional(),
        type: z
          .enum(["RECEIVE", "ISSUE", "TRANSFER_OUT", "TRANSFER_IN", "ADJUST", "RETURN", "DAMAGE", "COUNT", "OPENING"])
          .optional(),
        dateFrom: z.date().optional(),
        dateTo: z.date().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const { page, pageSize, productId, warehouseId, type, dateFrom, dateTo } = input;
      const skip = (page - 1) * pageSize;

      const where: Record<string, unknown> = { tenantId: ctx.tenantId };
      if (productId) where["productId"] = productId;
      if (warehouseId) where["warehouseId"] = warehouseId;
      if (type) where["type"] = type;
      if (dateFrom || dateTo) {
        where["createdAt"] = {
          ...(dateFrom && { gte: dateFrom }),
          ...(dateTo && { lte: dateTo }),
        };
      }

      const [total, movements] = await Promise.all([
        ctx.prisma.stockMovement.count({ where }),
        ctx.prisma.stockMovement.findMany({
          where,
          skip,
          take: pageSize,
          include: {
            product: { select: { id: true, name: true, sku: true } },
            warehouse: { select: { id: true, name: true } },
            user: { select: { id: true, name: true } },
            batch: { select: { id: true, batchNumber: true } },
          },
          orderBy: { createdAt: "desc" },
        }),
      ]);

      return { items: movements, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
    }),

  receive: protectedProcedure
    .input(
      z.object({
        productId: z.string(),
        variantId: z.string().optional(),
        batchId: z.string().optional(),
        warehouseId: z.string(),
        locationId: z.string().optional(),
        qty: z.number().positive(),
        unitCost: z.number().min(0),
        referenceId: z.string().optional(),
        referenceType: z.string().optional(),
        notes: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return StockMovementService.createMovement({
        ...input,
        type: "RECEIVE",
        tenantId: ctx.tenantId,
        createdBy: ctx.userId,
      });
    }),

  issue: protectedProcedure
    .input(
      z.object({
        productId: z.string(),
        variantId: z.string().optional(),
        batchId: z.string().optional(),
        warehouseId: z.string(),
        locationId: z.string().optional(),
        qty: z.number().positive(),
        unitCost: z.number().min(0).default(0),
        referenceId: z.string().optional(),
        referenceType: z.string().optional(),
        notes: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return StockMovementService.createMovement({
        ...input,
        type: "ISSUE",
        tenantId: ctx.tenantId,
        createdBy: ctx.userId,
      });
    }),

  adjust: protectedProcedure
    .input(
      z.object({
        productId: z.string(),
        variantId: z.string().optional(),
        warehouseId: z.string(),
        locationId: z.string().optional(),
        qty: z.number(), // can be negative for downward adjustment
        unitCost: z.number().min(0).default(0),
        notes: z.string().min(1, "Adjustment reason required"),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER", "MANAGER"]);

      return StockMovementService.createMovement({
        ...input,
        type: "ADJUST",
        tenantId: ctx.tenantId,
        createdBy: ctx.userId,
      });
    }),

  suggestBatches: protectedProcedure
    .input(
      z.object({
        productId: z.string(),
        warehouseId: z.string(),
        qtyNeeded: z.number().positive(),
      })
    )
    .query(async ({ ctx, input }) => {
      return StockMovementService.suggestFEFOBatches(
        ctx.tenantId,
        input.productId,
        input.warehouseId,
        input.qtyNeeded
      );
    }),
});
