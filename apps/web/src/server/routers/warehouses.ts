import { z } from "zod";
import { router, protectedProcedure, requireRole } from "../trpc";
import { TRPCError } from "@trpc/server";

export const warehousesRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => {
    const warehouses = await ctx.prisma.warehouse.findMany({
      where: { tenantId: ctx.tenantId, deletedAt: null },
      include: {
        _count: { select: { stockLevels: true, locations: true } },
      },
      orderBy: { name: "asc" },
    });

    // Get stock value per warehouse
    const stockValueData = await ctx.prisma.stockLevel.groupBy({
      by: ["warehouseId"],
      where: { tenantId: ctx.tenantId },
      _sum: { qtyOnHand: true },
    });

    const stockMap = new Map(stockValueData.map((s) => [s.warehouseId, Number(s._sum.qtyOnHand ?? 0)]));

    return warehouses.map((w) => ({
      ...w,
      totalSKUs: w._count.stockLevels,
      locationCount: w._count.locations,
      totalOnHand: stockMap.get(w.id) ?? 0,
    }));
  }),

  get: protectedProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      const warehouse = await ctx.prisma.warehouse.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId, deletedAt: null },
        include: {
          locations: {
            where: { isActive: true },
            orderBy: { aisle: "asc" },
          },
          _count: { select: { stockLevels: true } },
        },
      });
      if (!warehouse) throw new TRPCError({ code: "NOT_FOUND" });
      return warehouse;
    }),

  create: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1),
        code: z.string().min(1).toUpperCase(),
        type: z.enum(["MAIN", "SATELLITE", "THIRD_PARTY", "VIRTUAL"]),
        address: z.string().optional(),
        city: z.string().optional(),
        country: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER", "MANAGER"]);

      const existing = await ctx.prisma.warehouse.findFirst({
        where: { tenantId: ctx.tenantId, code: input.code, deletedAt: null },
      });
      if (existing) {
        throw new TRPCError({ code: "CONFLICT", message: "Warehouse code already exists" });
      }

      // Check plan limit
      const count = await ctx.prisma.warehouse.count({
        where: { tenantId: ctx.tenantId, deletedAt: null },
      });
      const tenant = await ctx.prisma.tenant.findUnique({
        where: { id: ctx.tenantId },
        select: { maxWarehouses: true },
      });
      if (tenant && count >= tenant.maxWarehouses) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Warehouse limit reached for your plan",
        });
      }

      return ctx.prisma.warehouse.create({
        data: { ...input, tenantId: ctx.tenantId },
      });
    }),

  update: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        name: z.string().min(1).optional(),
        type: z.enum(["MAIN", "SATELLITE", "THIRD_PARTY", "VIRTUAL"]).optional(),
        address: z.string().optional(),
        city: z.string().optional(),
        country: z.string().optional(),
        isActive: z.boolean().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER", "MANAGER"]);
      const { id, ...data } = input;

      const warehouse = await ctx.prisma.warehouse.findFirst({
        where: { id, tenantId: ctx.tenantId, deletedAt: null },
      });
      if (!warehouse) throw new TRPCError({ code: "NOT_FOUND" });

      return ctx.prisma.warehouse.update({ where: { id }, data });
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER"]);

      const activeStock = await ctx.prisma.stockLevel.findFirst({
        where: {
          warehouseId: input.id,
          tenantId: ctx.tenantId,
          qtyOnHand: { gt: 0 },
        },
      });
      if (activeStock) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Cannot delete warehouse with active stock",
        });
      }

      return ctx.prisma.warehouse.update({
        where: { id: input.id },
        data: { deletedAt: new Date() },
      });
    }),

  listLocations: protectedProcedure
    .input(z.object({ warehouseId: z.string() }))
    .query(async ({ ctx, input }) => {
      return ctx.prisma.location.findMany({
        where: { warehouseId: input.warehouseId, tenantId: ctx.tenantId },
        orderBy: { aisle: "asc" },
      });
    }),

  createLocation: protectedProcedure
    .input(
      z.object({
        warehouseId: z.string(),
        aisle: z.string().optional(),
        bay: z.string().optional(),
        shelf: z.string().optional(),
        bin: z.string().optional(),
        barcode: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER", "MANAGER"]);

      return ctx.prisma.location.create({
        data: { ...input, tenantId: ctx.tenantId },
      });
    }),
});
