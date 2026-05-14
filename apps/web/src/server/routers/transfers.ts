import { z } from "zod";
import { router, protectedProcedure, requireRole } from "../trpc";
import { TRPCError } from "@trpc/server";
import { StockMovementService } from "../services/StockMovementService";
import { pusherServer, CHANNELS, EVENTS } from "@/lib/pusher";

async function generateTransferNumber(prisma: any, tenantId: string): Promise<string> {
  const year = new Date().getFullYear();
  const count = await prisma.stockTransfer.count({
    where: { tenantId, transferNumber: { startsWith: `TR-${year}-` } },
  });
  const seq = String(count + 1).padStart(4, "0");
  return `TR-${year}-${seq}`;
}

export const transfersRouter = router({
  list: protectedProcedure
    .input(
      z.object({
        page: z.number().int().min(1).default(1),
        pageSize: z.number().int().min(1).max(100).default(25),
        status: z.enum(["DRAFT", "IN_TRANSIT", "RECEIVED", "CANCELLED"]).optional(),
        fromWarehouseId: z.string().optional(),
        toWarehouseId: z.string().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const { page, pageSize, status, fromWarehouseId, toWarehouseId } = input;
      const skip = (page - 1) * pageSize;

      const where: Record<string, unknown> = { tenantId: ctx.tenantId, deletedAt: null };
      if (status) where["status"] = status;
      if (fromWarehouseId) where["fromWarehouseId"] = fromWarehouseId;
      if (toWarehouseId) where["toWarehouseId"] = toWarehouseId;

      const [total, transfers] = await Promise.all([
        ctx.prisma.stockTransfer.count({ where }),
        ctx.prisma.stockTransfer.findMany({
          where,
          skip,
          take: pageSize,
          include: {
            fromWarehouse: { select: { id: true, name: true, code: true } },
            toWarehouse: { select: { id: true, name: true, code: true } },
            _count: { select: { items: true } },
          },
          orderBy: { createdAt: "desc" },
        }),
      ]);

      return { items: transfers, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
    }),

  get: protectedProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      const transfer = await ctx.prisma.stockTransfer.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId, deletedAt: null },
        include: {
          fromWarehouse: true,
          toWarehouse: true,
          createdByUser: { select: { id: true, name: true } },
          items: {
            include: {
              product: { select: { id: true, name: true, sku: true } },
              variant: { select: { id: true, name: true, sku: true } },
              batch: { select: { id: true, batchNumber: true } },
            },
          },
        },
      });
      if (!transfer) throw new TRPCError({ code: "NOT_FOUND" });
      return transfer;
    }),

  create: protectedProcedure
    .input(
      z.object({
        fromWarehouseId: z.string(),
        toWarehouseId: z.string(),
        expectedDate: z.date().optional(),
        notes: z.string().optional(),
        items: z.array(
          z.object({
            productId: z.string(),
            variantId: z.string().optional(),
            batchId: z.string().optional(),
            qtyRequested: z.number().positive(),
            notes: z.string().optional(),
          })
        ).min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER", "MANAGER", "STAFF"]);

      if (input.fromWarehouseId === input.toWarehouseId) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Source and destination warehouses must differ" });
      }

      const transferNumber = await generateTransferNumber(ctx.prisma, ctx.tenantId);

      return ctx.prisma.stockTransfer.create({
        data: {
          tenantId: ctx.tenantId,
          transferNumber,
          fromWarehouseId: input.fromWarehouseId,
          toWarehouseId: input.toWarehouseId,
          expectedDate: input.expectedDate,
          notes: input.notes,
          createdBy: ctx.userId,
          items: {
            create: input.items.map((item) => ({
              tenantId: ctx.tenantId,
              productId: item.productId,
              variantId: item.variantId,
              batchId: item.batchId,
              qtyRequested: item.qtyRequested,
              notes: item.notes,
            })),
          },
        },
        include: { items: true },
      });
    }),

  dispatch: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER", "MANAGER", "STAFF"]);

      const transfer = await ctx.prisma.stockTransfer.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId, deletedAt: null },
        include: { items: true },
      });
      if (!transfer) throw new TRPCError({ code: "NOT_FOUND" });
      if (transfer.status !== "DRAFT") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Transfer must be in DRAFT status to dispatch" });
      }

      // Create TRANSFER_OUT movements for each item
      for (const item of transfer.items) {
        await StockMovementService.createMovement({
          tenantId: ctx.tenantId,
          productId: item.productId,
          variantId: item.variantId ?? undefined,
          batchId: item.batchId ?? undefined,
          warehouseId: transfer.fromWarehouseId,
          type: "TRANSFER_OUT",
          qty: Number(item.qtyRequested),
          unitCost: 0,
          referenceId: transfer.id,
          referenceType: "StockTransfer",
          createdBy: ctx.userId,
        });

        await ctx.prisma.transferItem.update({
          where: { id: item.id },
          data: { qtySent: item.qtyRequested },
        });
      }

      const updated = await ctx.prisma.stockTransfer.update({
        where: { id: input.id },
        data: { status: "IN_TRANSIT", dispatchedAt: new Date() },
      });

      await pusherServer
        .trigger(CHANNELS.tenantAlerts(ctx.tenantId), EVENTS.TRANSFER_STATUS_CHANGED, {
          transferId: transfer.id,
          transferNumber: transfer.transferNumber,
          status: "IN_TRANSIT",
        })
        .catch(() => {});

      return updated;
    }),

  receive: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        items: z.array(
          z.object({
            itemId: z.string(),
            qtyReceived: z.number().positive(),
          })
        ),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER", "MANAGER", "STAFF"]);

      const transfer = await ctx.prisma.stockTransfer.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId, deletedAt: null },
        include: { items: true },
      });
      if (!transfer) throw new TRPCError({ code: "NOT_FOUND" });
      if (transfer.status !== "IN_TRANSIT") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Transfer must be IN_TRANSIT to receive" });
      }

      for (const receiveItem of input.items) {
        const item = transfer.items.find((i) => i.id === receiveItem.itemId);
        if (!item) continue;

        await StockMovementService.createMovement({
          tenantId: ctx.tenantId,
          productId: item.productId,
          variantId: item.variantId ?? undefined,
          batchId: item.batchId ?? undefined,
          warehouseId: transfer.toWarehouseId,
          type: "TRANSFER_IN",
          qty: receiveItem.qtyReceived,
          unitCost: 0,
          referenceId: transfer.id,
          referenceType: "StockTransfer",
          createdBy: ctx.userId,
        });

        await ctx.prisma.transferItem.update({
          where: { id: item.id },
          data: { qtyReceived: receiveItem.qtyReceived },
        });
      }

      return ctx.prisma.stockTransfer.update({
        where: { id: input.id },
        data: { status: "RECEIVED", receivedAt: new Date() },
      });
    }),

  cancel: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER", "MANAGER"]);

      const transfer = await ctx.prisma.stockTransfer.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId, deletedAt: null },
      });
      if (!transfer) throw new TRPCError({ code: "NOT_FOUND" });
      if (transfer.status !== "DRAFT") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Only DRAFT transfers can be cancelled" });
      }

      return ctx.prisma.stockTransfer.update({
        where: { id: input.id },
        data: { status: "CANCELLED" },
      });
    }),
});
