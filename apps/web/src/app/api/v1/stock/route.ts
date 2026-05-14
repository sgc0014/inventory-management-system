import { type NextRequest, NextResponse } from "next/server";
import { prisma } from "@ims/db";
import { validateApiKey, hasScope } from "@/lib/apiKeyAuth";
import { StockMovementService } from "@/server/services/StockMovementService";

export async function GET(req: NextRequest) {
  const ctx = await validateApiKey(req);
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasScope(ctx, "stock:read")) {
    return NextResponse.json({ error: "Insufficient scope" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1"));
  const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get("page_size") ?? "25")));
  const warehouseId = searchParams.get("warehouse_id") ?? undefined;
  const productId = searchParams.get("product_id") ?? undefined;
  const skip = (page - 1) * pageSize;

  const where = {
    tenantId: ctx.tenantId,
    ...(warehouseId && { warehouseId }),
    ...(productId && { productId }),
  };

  const [total, levels] = await Promise.all([
    prisma.stockLevel.count({ where }),
    prisma.stockLevel.findMany({
      where,
      skip,
      take: pageSize,
      include: {
        product: { select: { id: true, name: true, sku: true } },
        warehouse: { select: { id: true, name: true, code: true } },
        location: { select: { id: true, aisle: true, bin: true } },
      },
      orderBy: [{ product: { name: "asc" } }],
    }),
  ]);

  return NextResponse.json({
    data: levels,
    meta: { total, page, page_size: pageSize, total_pages: Math.ceil(total / pageSize) },
  });
}

export async function POST(req: NextRequest) {
  const ctx = await validateApiKey(req);
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasScope(ctx, "stock:write")) {
    return NextResponse.json({ error: "Insufficient scope" }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { product_id, warehouse_id, qty, unit_cost, notes, type } = body;

  if (
    !product_id ||
    typeof product_id !== "string" ||
    !warehouse_id ||
    typeof warehouse_id !== "string" ||
    typeof qty !== "number" ||
    !qty
  ) {
    return NextResponse.json(
      { error: "product_id, warehouse_id, qty are required" },
      { status: 400 }
    );
  }

  // Find a system user for the API key tenant to attribute the movement
  const systemUser = await prisma.user.findFirst({
    where: { tenantId: ctx.tenantId, role: "OWNER", deletedAt: null },
    select: { id: true },
  });
  if (!systemUser) {
    return NextResponse.json({ error: "Tenant owner not found" }, { status: 500 });
  }

  const movementType =
    typeof type === "string" && ["RECEIVE", "ISSUE", "ADJUST"].includes(type)
      ? (type as "RECEIVE" | "ISSUE" | "ADJUST")
      : "ADJUST";

  try {
    const result = await StockMovementService.createMovement({
      tenantId: ctx.tenantId,
      productId: product_id,
      warehouseId: warehouse_id,
      type: movementType,
      qty: Number(qty),
      unitCost: typeof unit_cost === "number" ? unit_cost : 0,
      notes: typeof notes === "string" ? notes : undefined,
      createdBy: systemUser.id,
    });

    return NextResponse.json({ data: result }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 400 });
  }
}
