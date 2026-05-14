import { prisma, type CostMethod } from "@ims/db";

export class CostingEngine {
  static async getUnitCost(
    tenantId: string,
    productId: string,
    qty: number,
    method: CostMethod
  ): Promise<number> {
    switch (method) {
      case "FIFO":
        return CostingEngine.getFIFOCost(tenantId, productId, qty);
      case "LIFO":
        return CostingEngine.getLIFOCost(tenantId, productId, qty);
      case "WEIGHTED_AVERAGE":
        return CostingEngine.getWeightedAvgCost(tenantId, productId);
      case "STANDARD":
        return CostingEngine.getStandardCost(tenantId, productId);
      default:
        return CostingEngine.getWeightedAvgCost(tenantId, productId);
    }
  }

  private static async getFIFOCost(
    tenantId: string,
    productId: string,
    qty: number
  ): Promise<number> {
    const movements = await prisma.stockMovement.findMany({
      where: { tenantId, productId, type: "RECEIVE" },
      orderBy: { createdAt: "asc" },
      take: 10,
    });
    if (movements.length === 0) return 0;
    let totalCost = 0;
    let totalQty = 0;
    for (const m of movements) {
      if (totalQty >= qty) break;
      const take = Math.min(Number(m.qty), qty - totalQty);
      totalCost += take * Number(m.unitCost);
      totalQty += take;
    }
    return totalQty > 0 ? totalCost / totalQty : 0;
  }

  private static async getLIFOCost(
    tenantId: string,
    productId: string,
    qty: number
  ): Promise<number> {
    const movements = await prisma.stockMovement.findMany({
      where: { tenantId, productId, type: "RECEIVE" },
      orderBy: { createdAt: "desc" },
      take: 10,
    });
    if (movements.length === 0) return 0;
    let totalCost = 0;
    let totalQty = 0;
    for (const m of movements) {
      if (totalQty >= qty) break;
      const take = Math.min(Number(m.qty), qty - totalQty);
      totalCost += take * Number(m.unitCost);
      totalQty += take;
    }
    return totalQty > 0 ? totalCost / totalQty : 0;
  }

  private static async getWeightedAvgCost(tenantId: string, productId: string): Promise<number> {
    const result = await prisma.stockMovement.aggregate({
      where: { tenantId, productId, type: "RECEIVE" },
      _avg: { unitCost: true },
    });
    return Number(result._avg.unitCost ?? 0);
  }

  private static async getStandardCost(tenantId: string, productId: string): Promise<number> {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { standardCost: true },
    });
    return Number(product?.standardCost ?? 0);
  }
}
