import { initTRPC, TRPCError } from "@trpc/server";
import { type NextRequest } from "next/server";
import { auth } from "@clerk/nextjs/server";
import superjson from "superjson";
import { ZodError } from "zod";
import { prisma } from "@ims/db";
import type { UserRole } from "@ims/db";
import { logger } from "@/lib/logger";

export interface TRPCContext {
  prisma: typeof prisma;
  tenantId: string;
  userId: string;
  role: UserRole;
  warehouseAccess: string[];
  req?: NextRequest;
}

export async function createTRPCContext(opts: { req: NextRequest }): Promise<TRPCContext> {
  const tenantId = opts.req.headers.get("x-tenant-id");
  if (!tenantId) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Tenant not found" });
  }

  const { userId: clerkUserId } = await auth();
  if (!clerkUserId) {
    throw new TRPCError({ code: "UNAUTHORIZED" });
  }

  const user = await prisma.user.findUnique({
    where: { tenantId_clerkUserId: { tenantId, clerkUserId } },
    select: { id: true, role: true, warehouseAccess: true },
  });

  if (!user) {
    throw new TRPCError({ code: "FORBIDDEN", message: "User not found in tenant" });
  }

  return {
    prisma,
    tenantId,
    userId: user.id,
    role: user.role,
    warehouseAccess: user.warehouseAccess,
    req: opts.req,
  };
}

const t = initTRPC.context<TRPCContext>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      data: {
        ...shape.data,
        zodError: error.cause instanceof ZodError ? error.cause.flatten() : null,
      },
    };
  },
});

export const router = t.router;
export const publicProcedure = t.procedure;
export const protectedProcedure = t.procedure;

export function requireRole(ctx: TRPCContext, roles: UserRole[]) {
  if (!roles.includes(ctx.role)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: `Required role: ${roles.join(" or ")}. You have: ${ctx.role}`,
    });
  }
}

export function requireWarehouseAccess(ctx: TRPCContext, warehouseId: string) {
  if (ctx.role === "OWNER" || ctx.role === "MANAGER") return;
  if (!ctx.warehouseAccess.includes(warehouseId)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "You do not have access to this warehouse",
    });
  }
}

// Suppress unused import warning
void logger;
