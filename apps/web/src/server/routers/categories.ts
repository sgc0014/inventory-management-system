import { z } from "zod";
import { router, protectedProcedure, requireRole } from "../trpc";
import { TRPCError } from "@trpc/server";

export const categoriesRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => {
    return ctx.prisma.category.findMany({
      where: { tenantId: ctx.tenantId },
      include: {
        _count: { select: { products: true, children: true } },
        parent: { select: { id: true, name: true } },
      },
      orderBy: { name: "asc" },
    });
  }),

  create: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1),
        parentId: z.string().optional(),
        color: z.string().optional(),
        icon: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER", "MANAGER"]);

      return ctx.prisma.category.create({
        data: { ...input, tenantId: ctx.tenantId },
      });
    }),

  update: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        name: z.string().min(1).optional(),
        parentId: z.string().nullable().optional(),
        color: z.string().optional(),
        icon: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER", "MANAGER"]);
      const { id, ...data } = input;

      const category = await ctx.prisma.category.findFirst({
        where: { id, tenantId: ctx.tenantId },
      });
      if (!category) throw new TRPCError({ code: "NOT_FOUND" });

      return ctx.prisma.category.update({ where: { id }, data });
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string(), reassignToId: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER", "MANAGER"]);

      const category = await ctx.prisma.category.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId },
        include: { _count: { select: { products: true, children: true } } },
      });
      if (!category) throw new TRPCError({ code: "NOT_FOUND" });

      if (category._count.children > 0) {
        // Re-parent children to parent of deleted category
        await ctx.prisma.category.updateMany({
          where: { parentId: input.id, tenantId: ctx.tenantId },
          data: { parentId: input.reassignToId ?? null },
        });
      }

      if (category._count.products > 0) {
        await ctx.prisma.product.updateMany({
          where: { categoryId: input.id, tenantId: ctx.tenantId },
          data: { categoryId: input.reassignToId ?? null },
        });
      }

      return ctx.prisma.category.delete({ where: { id: input.id } });
    }),
});
