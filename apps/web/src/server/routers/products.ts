import { z } from "zod";
import { router, protectedProcedure, requireRole } from "../trpc";
import { TRPCError } from "@trpc/server";
import Papa from "papaparse";

export const productsRouter = router({
  list: protectedProcedure
    .input(
      z.object({
        page: z.number().int().min(1).default(1),
        pageSize: z.number().int().min(1).max(100).default(25),
        search: z.string().optional(),
        categoryId: z.string().optional(),
        supplierId: z.string().optional(),
        isActive: z.boolean().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const { page, pageSize, search, categoryId, supplierId, isActive } = input;
      const skip = (page - 1) * pageSize;

      const where = {
        tenantId: ctx.tenantId,
        deletedAt: null,
        ...(search && {
          OR: [
            { name: { contains: search, mode: "insensitive" as const } },
            { sku: { contains: search, mode: "insensitive" as const } },
            { barcode: { contains: search, mode: "insensitive" as const } },
          ],
        }),
        ...(categoryId && { categoryId }),
        ...(supplierId && {
          productSuppliers: { some: { supplierId } },
        }),
        ...(isActive !== undefined && { isActive }),
      };

      const [total, products] = await Promise.all([
        ctx.prisma.product.count({ where }),
        ctx.prisma.product.findMany({
          where,
          skip,
          take: pageSize,
          include: {
            category: { select: { id: true, name: true } },
            unit: { select: { id: true, name: true, abbreviation: true } },
            stockLevels: {
              select: { qtyOnHand: true, qtyReserved: true },
            },
          },
          orderBy: { name: "asc" },
        }),
      ]);

      const items = products.map((p) => ({
        ...p,
        totalOnHand: p.stockLevels.reduce((acc, s) => acc + Number(s.qtyOnHand), 0),
        totalAvailable: p.stockLevels.reduce(
          (acc, s) => acc + Math.max(0, Number(s.qtyOnHand) - Number(s.qtyReserved)),
          0
        ),
      }));

      return { items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
    }),

  get: protectedProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      const product = await ctx.prisma.product.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId, deletedAt: null },
        include: {
          category: true,
          unit: true,
          variants: { where: { isActive: true } },
          productSuppliers: {
            include: { supplier: { select: { id: true, name: true, code: true } } },
          },
          stockLevels: {
            include: {
              warehouse: { select: { id: true, name: true, code: true } },
              location: { select: { id: true, aisle: true, bay: true, bin: true } },
            },
          },
          batches: {
            where: { qtyRemaining: { gt: 0 } },
            orderBy: { expiryDate: "asc" },
            take: 20,
          },
        },
      });
      if (!product) throw new TRPCError({ code: "NOT_FOUND" });

      const recentMovements = await ctx.prisma.stockMovement.findMany({
        where: { tenantId: ctx.tenantId, productId: input.id },
        orderBy: { createdAt: "desc" },
        take: 20,
        include: {
          warehouse: { select: { id: true, name: true } },
          user: { select: { id: true, name: true } },
        },
      });

      return { ...product, recentMovements };
    }),

  create: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1),
        sku: z.string().min(1),
        barcode: z.string().optional(),
        categoryId: z.string().optional(),
        unitId: z.string().optional(),
        description: z.string().optional(),
        reorderPoint: z.number().min(0).default(0),
        reorderQty: z.number().min(0).default(0),
        leadTimeDays: z.number().int().min(0).default(0),
        hasVariants: z.boolean().default(false),
        hasExpiry: z.boolean().default(false),
        hasBatches: z.boolean().default(false),
        costMethod: z.enum(["FIFO", "LIFO", "WEIGHTED_AVERAGE", "STANDARD"]).default("WEIGHTED_AVERAGE"),
        standardCost: z.number().min(0).optional(),
        weight: z.number().min(0).optional(),
        weightUnit: z.string().optional(),
        tags: z.array(z.string()).default([]),
        notes: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER", "MANAGER"]);

      const existing = await ctx.prisma.product.findFirst({
        where: { tenantId: ctx.tenantId, sku: input.sku, deletedAt: null },
      });
      if (existing) {
        throw new TRPCError({ code: "CONFLICT", message: "SKU already exists" });
      }

      const count = await ctx.prisma.product.count({
        where: { tenantId: ctx.tenantId, deletedAt: null },
      });
      const tenant = await ctx.prisma.tenant.findUnique({
        where: { id: ctx.tenantId },
        select: { maxSkus: true },
      });
      if (tenant && count >= tenant.maxSkus) {
        throw new TRPCError({ code: "FORBIDDEN", message: "SKU limit reached for your plan" });
      }

      return ctx.prisma.product.create({
        data: { ...input, tenantId: ctx.tenantId },
      });
    }),

  update: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        name: z.string().min(1).optional(),
        barcode: z.string().optional(),
        categoryId: z.string().optional(),
        unitId: z.string().optional(),
        description: z.string().optional(),
        reorderPoint: z.number().min(0).optional(),
        reorderQty: z.number().min(0).optional(),
        leadTimeDays: z.number().int().min(0).optional(),
        hasExpiry: z.boolean().optional(),
        hasBatches: z.boolean().optional(),
        costMethod: z.enum(["FIFO", "LIFO", "WEIGHTED_AVERAGE", "STANDARD"]).optional(),
        standardCost: z.number().min(0).optional(),
        weight: z.number().min(0).optional(),
        weightUnit: z.string().optional(),
        tags: z.array(z.string()).optional(),
        notes: z.string().optional(),
        isActive: z.boolean().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER", "MANAGER"]);
      const { id, ...data } = input;

      const product = await ctx.prisma.product.findFirst({
        where: { id, tenantId: ctx.tenantId, deletedAt: null },
      });
      if (!product) throw new TRPCError({ code: "NOT_FOUND" });

      return ctx.prisma.product.update({ where: { id }, data });
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER", "MANAGER"]);

      const activeStock = await ctx.prisma.stockLevel.findFirst({
        where: { productId: input.id, tenantId: ctx.tenantId, qtyOnHand: { gt: 0 } },
      });
      if (activeStock) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Cannot delete product with active stock",
        });
      }

      return ctx.prisma.product.update({
        where: { id: input.id },
        data: { deletedAt: new Date() },
      });
    }),

  createVariant: protectedProcedure
    .input(
      z.object({
        productId: z.string(),
        name: z.string().min(1),
        sku: z.string().min(1),
        barcode: z.string().optional(),
        attributes: z.record(z.string()).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER", "MANAGER"]);

      const product = await ctx.prisma.product.findFirst({
        where: { id: input.productId, tenantId: ctx.tenantId, deletedAt: null },
      });
      if (!product) throw new TRPCError({ code: "NOT_FOUND" });

      const existing = await ctx.prisma.productVariant.findFirst({
        where: { productId: input.productId, sku: input.sku },
      });
      if (existing) {
        throw new TRPCError({ code: "CONFLICT", message: "Variant SKU already exists" });
      }

      return ctx.prisma.productVariant.create({
        data: { ...input, tenantId: ctx.tenantId },
      });
    }),

  getStockLevels: protectedProcedure
    .input(z.object({ productId: z.string() }))
    .query(async ({ ctx, input }) => {
      return ctx.prisma.stockLevel.findMany({
        where: { productId: input.productId, tenantId: ctx.tenantId },
        include: {
          warehouse: { select: { id: true, name: true, code: true } },
          location: { select: { id: true, aisle: true, bay: true, bin: true } },
          variant: { select: { id: true, name: true, sku: true } },
        },
        orderBy: [{ warehouse: { name: "asc" } }],
      });
    }),

  importCSV: protectedProcedure
    .input(z.object({ csvData: z.string() }))
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER", "MANAGER"]);

      const parsed = Papa.parse<Record<string, string>>(input.csvData, {
        header: true,
        skipEmptyLines: true,
      });

      if (parsed.errors.length > 0) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "CSV parse error: " + parsed.errors[0]?.message });
      }

      const results = { created: 0, updated: 0, errors: [] as string[] };

      for (const row of parsed.data) {
        try {
          const sku = row["sku"]?.trim();
          if (!sku) continue;

          const existing = await ctx.prisma.product.findFirst({
            where: { tenantId: ctx.tenantId, sku, deletedAt: null },
          });

          const data = {
            name: row["name"]?.trim() ?? sku,
            barcode: row["barcode"]?.trim() || undefined,
            description: row["description"]?.trim() || undefined,
            reorderPoint: parseFloat(row["reorder_point"] ?? "0") || 0,
            reorderQty: parseFloat(row["reorder_qty"] ?? "0") || 0,
            leadTimeDays: parseInt(row["lead_time_days"] ?? "0") || 0,
            tags: row["tags"] ? row["tags"].split(",").map((t) => t.trim()) : [],
          };

          if (existing) {
            await ctx.prisma.product.update({ where: { id: existing.id }, data });
            results.updated++;
          } else {
            await ctx.prisma.product.create({
              data: { ...data, sku, tenantId: ctx.tenantId },
            });
            results.created++;
          }
        } catch (err) {
          results.errors.push(`Row ${parsed.data.indexOf(row) + 1}: ${String(err)}`);
        }
      }

      return results;
    }),

  exportCSV: protectedProcedure.query(async ({ ctx }) => {
    const products = await ctx.prisma.product.findMany({
      where: { tenantId: ctx.tenantId, deletedAt: null },
      include: {
        category: { select: { name: true } },
        unit: { select: { abbreviation: true } },
        stockLevels: { select: { qtyOnHand: true } },
      },
      orderBy: { name: "asc" },
    });

    const rows = products.map((p) => ({
      sku: p.sku,
      name: p.name,
      barcode: p.barcode ?? "",
      category: p.category?.name ?? "",
      unit: p.unit?.abbreviation ?? "",
      total_on_hand: p.stockLevels.reduce((acc, s) => acc + Number(s.qtyOnHand), 0),
      reorder_point: Number(p.reorderPoint),
      reorder_qty: Number(p.reorderQty),
      lead_time_days: p.leadTimeDays,
      cost_method: p.costMethod,
      is_active: p.isActive,
      tags: p.tags.join(","),
    }));

    return Papa.unparse(rows);
  }),
});
