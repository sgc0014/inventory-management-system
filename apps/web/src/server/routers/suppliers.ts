import { z } from "zod";
import { router, protectedProcedure, requireRole } from "../trpc";
import { TRPCError } from "@trpc/server";

export const suppliersRouter = router({
  list: protectedProcedure
    .input(
      z.object({
        page: z.number().int().min(1).default(1),
        pageSize: z.number().int().min(1).max(100).default(25),
        search: z.string().optional(),
        isActive: z.boolean().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const { page, pageSize, search, isActive } = input;
      const skip = (page - 1) * pageSize;

      const where = {
        tenantId: ctx.tenantId,
        deletedAt: null,
        ...(search && {
          OR: [
            { name: { contains: search, mode: "insensitive" as const } },
            { code: { contains: search, mode: "insensitive" as const } },
            { email: { contains: search, mode: "insensitive" as const } },
          ],
        }),
        ...(isActive !== undefined && { isActive }),
      };

      const [total, suppliers] = await Promise.all([
        ctx.prisma.supplier.count({ where }),
        ctx.prisma.supplier.findMany({
          where,
          skip,
          take: pageSize,
          include: { _count: { select: { productSuppliers: true, purchaseOrders: true } } },
          orderBy: { name: "asc" },
        }),
      ]);

      return { items: suppliers, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
    }),

  get: protectedProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      const supplier = await ctx.prisma.supplier.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId, deletedAt: null },
        include: {
          _count: { select: { productSuppliers: true, purchaseOrders: true } },
        },
      });
      if (!supplier) throw new TRPCError({ code: "NOT_FOUND" });
      return supplier;
    }),

  create: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1),
        code: z.string().min(1),
        email: z.string().email().optional(),
        phone: z.string().optional(),
        address: z.string().optional(),
        city: z.string().optional(),
        country: z.string().optional(),
        contactName: z.string().optional(),
        paymentTerms: z.string().optional(),
        leadTimeDays: z.number().int().min(0).default(0),
        rating: z.number().int().min(1).max(5).optional(),
        notes: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER", "MANAGER"]);

      const existing = await ctx.prisma.supplier.findFirst({
        where: { tenantId: ctx.tenantId, code: input.code, deletedAt: null },
      });
      if (existing) {
        throw new TRPCError({ code: "CONFLICT", message: "Supplier code already exists" });
      }

      return ctx.prisma.supplier.create({
        data: { ...input, tenantId: ctx.tenantId },
      });
    }),

  update: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        name: z.string().min(1).optional(),
        email: z.string().email().optional(),
        phone: z.string().optional(),
        address: z.string().optional(),
        city: z.string().optional(),
        country: z.string().optional(),
        contactName: z.string().optional(),
        paymentTerms: z.string().optional(),
        leadTimeDays: z.number().int().min(0).optional(),
        rating: z.number().int().min(1).max(5).optional(),
        notes: z.string().optional(),
        isActive: z.boolean().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER", "MANAGER"]);
      const { id, ...data } = input;

      const supplier = await ctx.prisma.supplier.findFirst({
        where: { id, tenantId: ctx.tenantId, deletedAt: null },
      });
      if (!supplier) throw new TRPCError({ code: "NOT_FOUND" });

      return ctx.prisma.supplier.update({ where: { id }, data });
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER"]);

      const openPOs = await ctx.prisma.purchaseOrder.findFirst({
        where: {
          supplierId: input.id,
          tenantId: ctx.tenantId,
          status: { in: ["DRAFT", "SENT", "CONFIRMED", "PARTIAL"] },
          deletedAt: null,
        },
      });
      if (openPOs) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Cannot delete supplier with open purchase orders",
        });
      }

      return ctx.prisma.supplier.update({
        where: { id: input.id },
        data: { deletedAt: new Date() },
      });
    }),

  getProducts: protectedProcedure
    .input(z.object({ supplierId: z.string() }))
    .query(async ({ ctx, input }) => {
      return ctx.prisma.productSupplier.findMany({
        where: { supplierId: input.supplierId, tenantId: ctx.tenantId },
        include: {
          product: { select: { id: true, name: true, sku: true, isActive: true } },
        },
        orderBy: { product: { name: "asc" } },
      });
    }),

  linkProduct: protectedProcedure
    .input(
      z.object({
        supplierId: z.string(),
        productId: z.string(),
        supplierSku: z.string().optional(),
        unitCost: z.number().min(0).default(0),
        minOrderQty: z.number().min(0).default(1),
        isPreferred: z.boolean().default(false),
        leadTimeDays: z.number().int().min(0).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER", "MANAGER"]);

      return ctx.prisma.productSupplier.upsert({
        where: { productId_supplierId: { productId: input.productId, supplierId: input.supplierId } },
        create: { ...input, tenantId: ctx.tenantId },
        update: {
          supplierSku: input.supplierSku,
          unitCost: input.unitCost,
          minOrderQty: input.minOrderQty,
          isPreferred: input.isPreferred,
          leadTimeDays: input.leadTimeDays,
        },
      });
    }),

  unlinkProduct: protectedProcedure
    .input(z.object({ supplierId: z.string(), productId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER", "MANAGER"]);

      return ctx.prisma.productSupplier.delete({
        where: { productId_supplierId: { productId: input.productId, supplierId: input.supplierId } },
      });
    }),
});
