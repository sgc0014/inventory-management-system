import { z } from "zod";
import { router, protectedProcedure, requireRole } from "../trpc";
import { TRPCError } from "@trpc/server";
import { StockMovementService } from "../services/StockMovementService";
import { pusherServer, CHANNELS, EVENTS } from "@/lib/pusher";

async function generatePONumber(prisma: any, tenantId: string): Promise<string> {
  const year = new Date().getFullYear();
  const count = await prisma.purchaseOrder.count({
    where: { tenantId, poNumber: { startsWith: `PO-${year}-` } },
  });
  const seq = String(count + 1).padStart(4, "0");
  return `PO-${year}-${seq}`;
}

export const purchaseOrdersRouter = router({
  list: protectedProcedure
    .input(
      z.object({
        page: z.number().int().min(1).default(1),
        pageSize: z.number().int().min(1).max(100).default(25),
        status: z
          .enum(["DRAFT", "SENT", "CONFIRMED", "PARTIAL", "RECEIVED", "CLOSED", "CANCELLED"])
          .optional(),
        supplierId: z.string().optional(),
        warehouseId: z.string().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const { page, pageSize, status, supplierId, warehouseId } = input;
      const skip = (page - 1) * pageSize;

      const where: Record<string, unknown> = { tenantId: ctx.tenantId, deletedAt: null };
      if (status) where["status"] = status;
      if (supplierId) where["supplierId"] = supplierId;
      if (warehouseId) where["warehouseId"] = warehouseId;

      const [total, pos] = await Promise.all([
        ctx.prisma.purchaseOrder.count({ where }),
        ctx.prisma.purchaseOrder.findMany({
          where,
          skip,
          take: pageSize,
          include: {
            supplier: { select: { id: true, name: true, code: true } },
            warehouse: { select: { id: true, name: true } },
            _count: { select: { items: true } },
          },
          orderBy: { createdAt: "desc" },
        }),
      ]);

      return { items: pos, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
    }),

  get: protectedProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      const po = await ctx.prisma.purchaseOrder.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId, deletedAt: null },
        include: {
          supplier: true,
          warehouse: { select: { id: true, name: true, code: true } },
          createdByUser: { select: { id: true, name: true } },
          items: {
            include: {
              product: { select: { id: true, name: true, sku: true } },
              variant: { select: { id: true, name: true, sku: true } },
            },
          },
        },
      });
      if (!po) throw new TRPCError({ code: "NOT_FOUND" });
      return po;
    }),

  create: protectedProcedure
    .input(
      z.object({
        supplierId: z.string(),
        warehouseId: z.string(),
        expectedDate: z.date().optional(),
        notes: z.string().optional(),
        internalNotes: z.string().optional(),
        taxRate: z.number().min(0).max(1).default(0),
        shippingCost: z.number().min(0).default(0),
        items: z.array(
          z.object({
            productId: z.string(),
            variantId: z.string().optional(),
            description: z.string().optional(),
            qtyOrdered: z.number().positive(),
            unitCost: z.number().min(0),
            notes: z.string().optional(),
          })
        ).min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER", "MANAGER"]);

      const poNumber = await generatePONumber(ctx.prisma, ctx.tenantId);

      const subtotal = input.items.reduce((acc, item) => acc + item.qtyOrdered * item.unitCost, 0);
      const taxAmount = subtotal * input.taxRate;
      const total = subtotal + taxAmount + input.shippingCost;

      const po = await ctx.prisma.purchaseOrder.create({
        data: {
          tenantId: ctx.tenantId,
          poNumber,
          supplierId: input.supplierId,
          warehouseId: input.warehouseId,
          expectedDate: input.expectedDate,
          notes: input.notes,
          internalNotes: input.internalNotes,
          taxRate: input.taxRate,
          taxAmount,
          shippingCost: input.shippingCost,
          subtotal,
          total,
          createdBy: ctx.userId,
          items: {
            create: input.items.map((item) => ({
              tenantId: ctx.tenantId,
              productId: item.productId,
              variantId: item.variantId,
              description: item.description,
              qtyOrdered: item.qtyOrdered,
              unitCost: item.unitCost,
              subtotal: item.qtyOrdered * item.unitCost,
              notes: item.notes,
            })),
          },
        },
        include: {
          items: true,
          supplier: { select: { id: true, name: true } },
        },
      });

      return po;
    }),

  update: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        expectedDate: z.date().optional(),
        notes: z.string().optional(),
        internalNotes: z.string().optional(),
        shippingCost: z.number().min(0).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER", "MANAGER"]);
      const { id, ...data } = input;

      const po = await ctx.prisma.purchaseOrder.findFirst({
        where: { id, tenantId: ctx.tenantId, deletedAt: null },
      });
      if (!po) throw new TRPCError({ code: "NOT_FOUND" });

      if (!["DRAFT"].includes(po.status)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Can only update DRAFT purchase orders" });
      }

      return ctx.prisma.purchaseOrder.update({ where: { id }, data });
    }),

  send: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER", "MANAGER"]);

      const po = await ctx.prisma.purchaseOrder.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId, deletedAt: null },
        include: {
          supplier: true,
          items: { include: { product: { select: { name: true, sku: true } } } },
        },
      });
      if (!po) throw new TRPCError({ code: "NOT_FOUND" });
      if (po.status !== "DRAFT") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "PO must be in DRAFT status to send" });
      }

      const updated = await ctx.prisma.purchaseOrder.update({
        where: { id: input.id },
        data: { status: "SENT", sentAt: new Date() },
      });

      // Send email to supplier if they have an email
      if (po.supplier.email) {
        try {
          const { resend } = await import("@ims/emails");
          await resend.emails.send({
            from: process.env.FROM_EMAIL!,
            to: po.supplier.email,
            subject: `Purchase Order ${po.poNumber}`,
            text: `Please find attached purchase order ${po.poNumber}. Total: ${Number(po.total).toFixed(2)}`,
          });
        } catch {
          // Non-blocking — PO status is already updated
        }
      }

      await pusherServer
        .trigger(CHANNELS.tenantAlerts(ctx.tenantId), EVENTS.PO_STATUS_CHANGED, {
          poId: po.id,
          poNumber: po.poNumber,
          status: "SENT",
        })
        .catch(() => {});

      return updated;
    }),

  confirm: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER", "MANAGER"]);

      const po = await ctx.prisma.purchaseOrder.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId, deletedAt: null },
      });
      if (!po) throw new TRPCError({ code: "NOT_FOUND" });
      if (po.status !== "SENT") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "PO must be in SENT status to confirm" });
      }

      return ctx.prisma.purchaseOrder.update({
        where: { id: input.id },
        data: { status: "CONFIRMED", confirmedAt: new Date() },
      });
    }),

  receive: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        items: z.array(
          z.object({
            itemId: z.string(),
            qtyReceived: z.number().positive(),
            batchNumber: z.string().optional(),
            lotNumber: z.string().optional(),
            expiryDate: z.date().optional(),
            unitCost: z.number().min(0).optional(),
          })
        ),
      })
    )
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER", "MANAGER", "STAFF"]);

      const po = await ctx.prisma.purchaseOrder.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId, deletedAt: null },
        include: {
          items: {
            include: { product: true },
          },
        },
      });
      if (!po) throw new TRPCError({ code: "NOT_FOUND" });
      if (!["CONFIRMED", "PARTIAL", "SENT"].includes(po.status)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "PO is not in a receivable status" });
      }

      for (const receiveItem of input.items) {
        const poItem = po.items.find((i) => i.id === receiveItem.itemId);
        if (!poItem) continue;

        const unitCost = receiveItem.unitCost ?? Number(poItem.unitCost);

        // Create or find batch if batch tracking enabled
        let batchId: string | undefined;
        if (receiveItem.batchNumber) {
          // Try to find an existing batch with same batchNumber for this product
          let batch = await ctx.prisma.batch.findFirst({
            where: {
              tenantId: ctx.tenantId,
              productId: poItem.productId,
              batchNumber: receiveItem.batchNumber,
            },
          });

          if (batch) {
            await ctx.prisma.batch.update({
              where: { id: batch.id },
              data: {
                qtyRemaining: { increment: receiveItem.qtyReceived },
                qtyInitial: { increment: receiveItem.qtyReceived },
              },
            });
          } else {
            batch = await ctx.prisma.batch.create({
              data: {
                tenantId: ctx.tenantId,
                productId: poItem.productId,
                supplierId: po.supplierId,
                batchNumber: receiveItem.batchNumber,
                lotNumber: receiveItem.lotNumber,
                expiryDate: receiveItem.expiryDate,
                qtyInitial: receiveItem.qtyReceived,
                qtyRemaining: receiveItem.qtyReceived,
                costPerUnit: unitCost,
                warehouseId: po.warehouseId,
              },
            });
          }
          batchId = batch.id;
        }

        // Create stock movement
        await StockMovementService.createMovement({
          tenantId: ctx.tenantId,
          productId: poItem.productId,
          variantId: poItem.variantId ?? undefined,
          batchId,
          warehouseId: po.warehouseId,
          type: "RECEIVE",
          qty: receiveItem.qtyReceived,
          unitCost,
          referenceId: po.id,
          referenceType: "PurchaseOrder",
          createdBy: ctx.userId,
        });

        // Update qty received on PO item
        await ctx.prisma.pOItem.update({
          where: { id: receiveItem.itemId },
          data: { qtyReceived: { increment: receiveItem.qtyReceived } },
        });
      }

      // Update PO status
      const updatedItems = await ctx.prisma.pOItem.findMany({ where: { poId: po.id } });
      const allReceived = updatedItems.every((i) => Number(i.qtyReceived) >= Number(i.qtyOrdered));
      const anyReceived = updatedItems.some((i) => Number(i.qtyReceived) > 0);

      const newStatus = allReceived ? "RECEIVED" : anyReceived ? "PARTIAL" : po.status;

      return ctx.prisma.purchaseOrder.update({
        where: { id: po.id },
        data: {
          status: newStatus,
          ...(allReceived && { receivedDate: new Date() }),
        },
      });
    }),

  cancel: protectedProcedure
    .input(z.object({ id: z.string(), reason: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      requireRole(ctx, ["OWNER", "MANAGER"]);

      const po = await ctx.prisma.purchaseOrder.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId, deletedAt: null },
      });
      if (!po) throw new TRPCError({ code: "NOT_FOUND" });
      if (["RECEIVED", "CLOSED", "CANCELLED"].includes(po.status)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Cannot cancel this PO" });
      }

      return ctx.prisma.purchaseOrder.update({
        where: { id: input.id },
        data: { status: "CANCELLED", internalNotes: input.reason },
      });
    }),

  generatePDFUrl: protectedProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      const po = await ctx.prisma.purchaseOrder.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId, deletedAt: null },
      });
      if (!po) throw new TRPCError({ code: "NOT_FOUND" });

      // Return presigned download URL — actual PDF generation is done client-side or via job
      const r2Endpoint = process.env.CLOUDFLARE_R2_ENDPOINT ?? "";
      const bucket = process.env.CLOUDFLARE_R2_BUCKET ?? "ims-uploads";
      return {
        url: `${r2Endpoint}/${bucket}/pos/${ctx.tenantId}/${po.poNumber}.pdf`,
        poNumber: po.poNumber,
      };
    }),
});
