import { z } from "zod";
import { router, protectedProcedure, requireRole } from "../trpc";
import { TRPCError } from "@trpc/server";
import { clerkClient } from "@clerk/nextjs/server";

export const usersRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => {
    return ctx.prisma.user.findMany({
      where: { tenantId: ctx.tenantId, deletedAt: null },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        warehouseAccess: true,
        isActive: true,
        lastLoginAt: true,
        avatarUrl: true,
        createdAt: true,
      },
      orderBy: { name: "asc" },
    });
  }),

  invite: protectedProcedure
    .input(
      z.object({
        email: z.string().email(),
        name: z.string().min(1),
        role: z.enum(["OWNER", "MANAGER", "STAFF", "VIEWER"]).default("STAFF"),
        warehouseAccess: z.array(z.string()).default([]),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER", "MANAGER"]);

      const existing = await ctx.prisma.user.findFirst({
        where: { tenantId: ctx.tenantId, email: input.email, deletedAt: null },
      });
      if (existing) {
        throw new TRPCError({ code: "CONFLICT", message: "User already exists in this tenant" });
      }

      const count = await ctx.prisma.user.count({
        where: { tenantId: ctx.tenantId, deletedAt: null, isActive: true },
      });
      const tenant = await ctx.prisma.tenant.findUnique({
        where: { id: ctx.tenantId },
        select: { maxUsers: true, slug: true },
      });
      if (tenant && count >= tenant.maxUsers) {
        throw new TRPCError({ code: "FORBIDDEN", message: "User limit reached for your plan" });
      }

      // Send Clerk invitation
      const clerk = await clerkClient();
      const invitation = await clerk.invitations.createInvitation({
        emailAddress: input.email,
        redirectUrl: `https://${tenant?.slug}.${process.env.NEXT_PUBLIC_APP_DOMAIN}/sign-up`,
        publicMetadata: {
          tenantId: ctx.tenantId,
          role: input.role,
        },
      });

      // Create user record in DB (clerkUserId will be filled on first login)
      const user = await ctx.prisma.user.create({
        data: {
          tenantId: ctx.tenantId,
          clerkUserId: `pending_${invitation.id}`,
          email: input.email,
          name: input.name,
          role: input.role,
          warehouseAccess: input.warehouseAccess,
        },
      });

      return user;
    }),

  update: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        role: z.enum(["OWNER", "MANAGER", "STAFF", "VIEWER"]).optional(),
        warehouseAccess: z.array(z.string()).optional(),
        isActive: z.boolean().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER", "MANAGER"]);
      const { id, ...data } = input;

      const user = await ctx.prisma.user.findFirst({
        where: { id, tenantId: ctx.tenantId, deletedAt: null },
      });
      if (!user) throw new TRPCError({ code: "NOT_FOUND" });

      // Managers cannot promote to OWNER
      if (ctx.role === "MANAGER" && data.role === "OWNER") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Managers cannot assign OWNER role" });
      }

      return ctx.prisma.user.update({ where: { id }, data });
    }),

  remove: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER"]);

      if (input.id === ctx.userId) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Cannot remove yourself" });
      }

      const user = await ctx.prisma.user.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId, deletedAt: null },
      });
      if (!user) throw new TRPCError({ code: "NOT_FOUND" });

      return ctx.prisma.user.update({
        where: { id: input.id },
        data: { deletedAt: new Date(), isActive: false },
      });
    }),
});
