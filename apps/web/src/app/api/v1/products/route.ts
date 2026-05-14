import { type NextRequest, NextResponse } from "next/server";
import { prisma } from "@ims/db";
import { validateApiKey, hasScope } from "@/lib/apiKeyAuth";

export async function GET(req: NextRequest) {
  const ctx = await validateApiKey(req);
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasScope(ctx, "products:read")) {
    return NextResponse.json({ error: "Insufficient scope" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1"));
  const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get("page_size") ?? "25")));
  const search = searchParams.get("search") ?? undefined;
  const isActive = searchParams.get("is_active");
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
    ...(isActive !== null && { isActive: isActive === "true" }),
  };

  const [total, products] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      skip,
      take: pageSize,
      select: {
        id: true,
        name: true,
        sku: true,
        barcode: true,
        isActive: true,
        reorderPoint: true,
        reorderQty: true,
        leadTimeDays: true,
        costMethod: true,
        createdAt: true,
        updatedAt: true,
        stockLevels: { select: { qtyOnHand: true, qtyReserved: true, warehouseId: true } },
      },
      orderBy: { name: "asc" },
    }),
  ]);

  return NextResponse.json({
    data: products,
    meta: { total, page, page_size: pageSize, total_pages: Math.ceil(total / pageSize) },
  });
}

export async function POST(req: NextRequest) {
  const ctx = await validateApiKey(req);
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasScope(ctx, "products:write")) {
    return NextResponse.json({ error: "Insufficient scope" }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { name, sku } = body;
  if (!name || typeof name !== "string" || !sku || typeof sku !== "string") {
    return NextResponse.json({ error: "name and sku are required" }, { status: 400 });
  }

  const existing = await prisma.product.findFirst({
    where: { tenantId: ctx.tenantId, sku, deletedAt: null },
  });
  if (existing) {
    return NextResponse.json({ error: "SKU already exists" }, { status: 409 });
  }

  const product = await prisma.product.create({
    data: {
      tenantId: ctx.tenantId,
      name,
      sku,
      barcode: typeof body["barcode"] === "string" ? body["barcode"] : undefined,
      description: typeof body["description"] === "string" ? body["description"] : undefined,
      reorderPoint: typeof body["reorder_point"] === "number" ? body["reorder_point"] : 0,
      reorderQty: typeof body["reorder_qty"] === "number" ? body["reorder_qty"] : 0,
    },
  });

  return NextResponse.json({ data: product }, { status: 201 });
}
