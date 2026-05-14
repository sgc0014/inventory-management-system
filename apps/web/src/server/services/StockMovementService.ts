import { prisma, type MovementType, Prisma } from "@ims/db";
import { pusherServer, CHANNELS, EVENTS } from "@/lib/pusher";
import { redis, CACHE_KEYS } from "@/lib/redis";
import { logger } from "@/lib/logger";
import { TRPCError } from "@trpc/server";

interface StockMoveInput {
  tenantId: string;
  productId: string;
  variantId?: string;
  batchId?: string;
  warehouseId: string;
  locationId?: string;
  type: MovementType;
  qty: number;
  unitCost: number;
  referenceId?: string;
  referenceType?: string;
  notes?: string;
  createdBy: string;
}

interface BatchSuggestion {
  batchId: string;
  batchNumber: string;
  expiryDate: Date | null;
  qtyRemaining: number;
  unitCost: number;
}

export class StockMovementService {
  static async createMovement(input: StockMoveInput): Promise<{ movementId: string }> {
    const log = logger.child({ tenantId: input.tenantId, service: "StockMovementService" });

    const qtyDelta = StockMovementService.getQtyDelta(input.type, input.qty);

    if (["ISSUE", "TRANSFER_OUT", "DAMAGE", "RETURN"].includes(input.type)) {
      await StockMovementService.validateStockAvailability(
        input.tenantId,
        input.productId,
        input.variantId,
        input.warehouseId,
        input.qty,
        input.batchId
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const movement = await tx.stockMovement.create({
        data: {
          tenantId: input.tenantId,
          productId: input.productId,
          variantId: input.variantId,
          batchId: input.batchId,
          warehouseId: input.warehouseId,
          locationId: input.locationId,
          type: input.type,
          qty: new Prisma.Decimal(input.qty),
          unitCost: new Prisma.Decimal(input.unitCost),
          totalCost: new Prisma.Decimal(input.qty * input.unitCost),
          referenceId: input.referenceId,
          referenceType: input.referenceType,
          notes: input.notes,
          createdBy: input.createdBy,
        },
      });

      await StockMovementService.updateStockLevel(tx, input, qtyDelta);

      if (input.batchId && ["ISSUE", "TRANSFER_OUT", "DAMAGE"].includes(input.type)) {
        await tx.batch.update({
          where: { id: input.batchId },
          data: { qtyRemaining: { decrement: input.qty } },
        });
      }

      return movement;
    });

    await redis
      .del(CACHE_KEYS.stockLevel(input.tenantId, input.productId, input.warehouseId))
      .catch(() => {});
    await redis.del(CACHE_KEYS.dashboardKPIs(input.tenantId)).catch(() => {});

    await pusherServer
      .trigger(CHANNELS.tenantStock(input.tenantId), EVENTS.STOCK_UPDATED, {
        productId: input.productId,
        warehouseId: input.warehouseId,
        movementType: input.type,
        movementId: result.id,
      })
      .catch((err: unknown) => log.error({ err }, "Pusher trigger failed"));

    try {
      const { inngest } = await import("@ims/jobs");
      await inngest.send({
        name: "stock/movement.created",
        data: {
          tenantId: input.tenantId,
          productId: input.productId,
          warehouseId: input.warehouseId,
          movementId: result.id,
          movementType: input.type,
        },
      });
    } catch (err) {
      log.error({ err }, "Inngest send failed");
    }

    log.info({ movementId: result.id, type: input.type, qty: input.qty }, "Stock movement created");

    return { movementId: result.id };
  }

  private static getQtyDelta(
    type: MovementType,
    qty: number
  ): { onHandDelta: number; inTransitDelta: number; onOrderDelta: number } {
    switch (type) {
      case "RECEIVE":
        return { onHandDelta: qty, inTransitDelta: 0, onOrderDelta: 0 };
      case "TRANSFER_IN":
        return { onHandDelta: qty, inTransitDelta: -qty, onOrderDelta: 0 };
      case "ISSUE":
      case "DAMAGE":
      case "RETURN":
        return { onHandDelta: -qty, inTransitDelta: 0, onOrderDelta: 0 };
      case "TRANSFER_OUT":
        return { onHandDelta: -qty, inTransitDelta: qty, onOrderDelta: 0 };
      case "ADJUST":
      case "COUNT":
      case "OPENING":
        return { onHandDelta: qty, inTransitDelta: 0, onOrderDelta: 0 };
      default:
        return { onHandDelta: 0, inTransitDelta: 0, onOrderDelta: 0 };
    }
  }

  private static async updateStockLevel(
    tx: Prisma.TransactionClient,
    input: StockMoveInput,
    delta: { onHandDelta: number; inTransitDelta: number; onOrderDelta: number }
  ) {
    const existing = await tx.stockLevel.findFirst({
      where: {
        productId: input.productId,
        variantId: input.variantId ?? null,
        warehouseId: input.warehouseId,
        locationId: input.locationId ?? null,
        tenantId: input.tenantId,
      },
    });

    if (existing) {
      await tx.stockLevel.update({
        where: { id: existing.id },
        data: {
          qtyOnHand: { increment: delta.onHandDelta },
          qtyInTransit: { increment: delta.inTransitDelta },
          qtyOnOrder: { increment: delta.onOrderDelta },
        },
      });
    } else {
      await tx.stockLevel.create({
        data: {
          tenantId: input.tenantId,
          productId: input.productId,
          variantId: input.variantId,
          warehouseId: input.warehouseId,
          locationId: input.locationId,
          qtyOnHand: Math.max(0, delta.onHandDelta),
          qtyReserved: 0,
          qtyInTransit: Math.max(0, delta.inTransitDelta),
          qtyOnOrder: Math.max(0, delta.onOrderDelta),
        },
      });
    }
  }

  private static async validateStockAvailability(
    tenantId: string,
    productId: string,
    variantId: string | undefined,
    warehouseId: string,
    qty: number,
    batchId?: string
  ) {
    if (batchId) {
      const batch = await prisma.batch.findFirst({
        where: { id: batchId, tenantId, productId },
      });
      if (!batch) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Batch not found" });
      }
      if (Number(batch.qtyRemaining) < qty) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Insufficient batch stock. Available: ${batch.qtyRemaining}, Requested: ${qty}`,
        });
      }
      return;
    }

    const stockLevel = await prisma.stockLevel.findFirst({
      where: {
        tenantId,
        productId,
        variantId: variantId ?? null,
        warehouseId,
      },
    });

    const available = stockLevel
      ? Number(stockLevel.qtyOnHand) - Number(stockLevel.qtyReserved)
      : 0;

    if (available < qty) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: `Insufficient stock. Available: ${available}, Requested: ${qty}`,
      });
    }
  }

  static async suggestFEFOBatches(
    tenantId: string,
    productId: string,
    warehouseId: string,
    qtyNeeded: number
  ): Promise<BatchSuggestion[]> {
    const batches = await prisma.batch.findMany({
      where: {
        tenantId,
        productId,
        qtyRemaining: { gt: 0 },
        expiryDate: { not: null },
      },
      orderBy: [{ expiryDate: "asc" }],
    });

    const suggestions: BatchSuggestion[] = [];
    let remaining = qtyNeeded;

    for (const batch of batches) {
      if (remaining <= 0) break;
      const useQty = Math.min(Number(batch.qtyRemaining), remaining);
      suggestions.push({
        batchId: batch.id,
        batchNumber: batch.batchNumber,
        expiryDate: batch.expiryDate,
        qtyRemaining: Number(batch.qtyRemaining),
        unitCost: Number(batch.costPerUnit),
      });
      remaining -= useQty;
    }

    // Suppress unused variable
    void warehouseId;

    return suggestions;
  }
}
