import {
  PrismaClient,
  PlanTier,
  WarehouseType,
  CostMethod,
  MovementType,
  POStatus,
  UserRole,
} from "@prisma/client";

const prisma = new PrismaClient({
  log: ["info", "warn", "error"],
});

// ─── HELPERS ──────────────────────────────────────────────────────────────────

function slugify(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function generatePoNumber(index: number): string {
  const year = new Date().getFullYear();
  return `PO-${year}-${String(index).padStart(5, "0")}`;
}

// ─── MAIN ─────────────────────────────────────────────────────────────────────

async function main() {
  console.info("Starting seed...");

  // ── 1. Plans ────────────────────────────────────────────────────────────────
  console.info("Seeding plans...");

  const plans = [
    {
      name: "Free",
      tier: PlanTier.FREE,
      priceMonthly: 0,
      priceYearly: 0,
      maxWarehouses: 1,
      maxUsers: 2,
      maxSkus: 100,
      apiAccess: false,
      advancedReports: false,
    },
    {
      name: "Starter",
      tier: PlanTier.STARTER,
      priceMonthly: 29,
      priceYearly: 290,
      maxWarehouses: 3,
      maxUsers: 5,
      maxSkus: 500,
      apiAccess: false,
      advancedReports: false,
    },
    {
      name: "Growth",
      tier: PlanTier.GROWTH,
      priceMonthly: 79,
      priceYearly: 790,
      maxWarehouses: 10,
      maxUsers: 20,
      maxSkus: 5000,
      apiAccess: true,
      advancedReports: true,
    },
    {
      name: "Enterprise",
      tier: PlanTier.ENTERPRISE,
      priceMonthly: 199,
      priceYearly: 1990,
      maxWarehouses: 100,
      maxUsers: 200,
      maxSkus: 100000,
      apiAccess: true,
      advancedReports: true,
    },
  ];

  for (const plan of plans) {
    await prisma.plan.upsert({
      where: { tier: plan.tier },
      create: plan,
      update: {
        name: plan.name,
        priceMonthly: plan.priceMonthly,
        priceYearly: plan.priceYearly,
        maxWarehouses: plan.maxWarehouses,
        maxUsers: plan.maxUsers,
        maxSkus: plan.maxSkus,
        apiAccess: plan.apiAccess,
        advancedReports: plan.advancedReports,
      },
    });
  }

  console.info("Plans seeded.");

  // ── 2. Demo Tenant ──────────────────────────────────────────────────────────
  console.info("Seeding demo tenant...");

  const tenant = await prisma.tenant.upsert({
    where: { slug: "demo" },
    create: {
      name: "Demo Company Ltd.",
      slug: "demo",
      plan: PlanTier.GROWTH,
      logoUrl: null,
      primaryColor: "#2563eb",
      isActive: true,
      isSuspended: false,
      maxWarehouses: 10,
      maxUsers: 20,
      maxSkus: 5000,
      apiAccess: true,
      advancedReports: true,
      timezone: "America/New_York",
      currency: "USD",
    },
    update: {
      name: "Demo Company Ltd.",
      plan: PlanTier.GROWTH,
      isActive: true,
    },
  });

  console.info(`Demo tenant: ${tenant.id}`);

  // ── 3. Demo User (owner) ────────────────────────────────────────────────────
  console.info("Seeding demo user...");

  const ownerUser = await prisma.user.upsert({
    where: { tenantId_email: { tenantId: tenant.id, email: "owner@demo.com" } },
    create: {
      tenantId: tenant.id,
      clerkUserId: "user_demo_owner_001",
      email: "owner@demo.com",
      name: "Alex Johnson",
      role: UserRole.OWNER,
      warehouseAccess: [],
      isActive: true,
    },
    update: {
      name: "Alex Johnson",
      role: UserRole.OWNER,
      isActive: true,
    },
  });

  const managerUser = await prisma.user.upsert({
    where: {
      tenantId_email: { tenantId: tenant.id, email: "manager@demo.com" },
    },
    create: {
      tenantId: tenant.id,
      clerkUserId: "user_demo_manager_001",
      email: "manager@demo.com",
      name: "Sam Rivera",
      role: UserRole.MANAGER,
      warehouseAccess: [],
      isActive: true,
    },
    update: {
      name: "Sam Rivera",
      role: UserRole.MANAGER,
    },
  });

  console.info(`Owner user: ${ownerUser.id}`);

  // ── 4. Warehouses ────────────────────────────────────────────────────────────
  console.info("Seeding warehouses...");

  const whMain = await prisma.warehouse.upsert({
    where: { tenantId_code: { tenantId: tenant.id, code: "WH-MAIN" } },
    create: {
      tenantId: tenant.id,
      name: "Main Distribution Center",
      code: "WH-MAIN",
      address: "100 Commerce Blvd",
      city: "Atlanta",
      country: "US",
      type: WarehouseType.MAIN,
      isActive: true,
      isDefault: true,
    },
    update: { name: "Main Distribution Center", isDefault: true },
  });

  const whEast = await prisma.warehouse.upsert({
    where: { tenantId_code: { tenantId: tenant.id, code: "WH-EAST" } },
    create: {
      tenantId: tenant.id,
      name: "East Coast Satellite",
      code: "WH-EAST",
      address: "45 Logistics Park Dr",
      city: "Newark",
      country: "US",
      type: WarehouseType.SATELLITE,
      isActive: true,
      isDefault: false,
    },
    update: { name: "East Coast Satellite" },
  });

  const whWest = await prisma.warehouse.upsert({
    where: { tenantId_code: { tenantId: tenant.id, code: "WH-WEST" } },
    create: {
      tenantId: tenant.id,
      name: "West Coast Satellite",
      code: "WH-WEST",
      address: "200 Harbor Way",
      city: "Long Beach",
      country: "US",
      type: WarehouseType.SATELLITE,
      isActive: true,
      isDefault: false,
    },
    update: { name: "West Coast Satellite" },
  });

  console.info("Warehouses seeded.");

  // ── 5. Locations in Main Warehouse ──────────────────────────────────────────
  console.info("Seeding locations...");

  const locationDefs = [
    { aisle: "A", bay: "01", shelf: "1", bin: "A" },
    { aisle: "A", bay: "01", shelf: "1", bin: "B" },
    { aisle: "A", bay: "02", shelf: "1", bin: "A" },
    { aisle: "B", bay: "01", shelf: "2", bin: "A" },
    { aisle: "B", bay: "02", shelf: "2", bin: "B" },
    { aisle: "C", bay: "01", shelf: "3", bin: "A" },
  ];

  const locations = [];
  for (const loc of locationDefs) {
    const barcode = `LOC-${loc.aisle}${loc.bay}-S${loc.shelf}-${loc.bin}`;
    const existing = await prisma.location.findFirst({
      where: {
        warehouseId: whMain.id,
        aisle: loc.aisle,
        bay: loc.bay,
        shelf: loc.shelf,
        bin: loc.bin,
      },
    });
    if (existing) {
      locations.push(existing);
    } else {
      const created = await prisma.location.create({
        data: {
          warehouseId: whMain.id,
          tenantId: tenant.id,
          aisle: loc.aisle,
          bay: loc.bay,
          shelf: loc.shelf,
          bin: loc.bin,
          barcode,
          isActive: true,
        },
      });
      locations.push(created);
    }
  }

  console.info("Locations seeded.");

  // ── 6. Categories ────────────────────────────────────────────────────────────
  console.info("Seeding categories...");

  const catElectronics = await prisma.category.upsert({
    where: { id: `cat-${tenant.id}-electronics` },
    create: {
      id: `cat-${tenant.id}-electronics`,
      tenantId: tenant.id,
      name: "Electronics",
      color: "#2563eb",
      icon: "cpu",
      sortOrder: 1,
    },
    update: { name: "Electronics" },
  });

  const catOffice = await prisma.category.upsert({
    where: { id: `cat-${tenant.id}-office` },
    create: {
      id: `cat-${tenant.id}-office`,
      tenantId: tenant.id,
      name: "Office Supplies",
      color: "#059669",
      icon: "briefcase",
      sortOrder: 2,
    },
    update: { name: "Office Supplies" },
  });

  const catMRO = await prisma.category.upsert({
    where: { id: `cat-${tenant.id}-mro` },
    create: {
      id: `cat-${tenant.id}-mro`,
      tenantId: tenant.id,
      name: "MRO",
      color: "#d97706",
      icon: "tool",
      sortOrder: 3,
    },
    update: { name: "MRO" },
  });

  const catPackaging = await prisma.category.upsert({
    where: { id: `cat-${tenant.id}-packaging` },
    create: {
      id: `cat-${tenant.id}-packaging`,
      tenantId: tenant.id,
      name: "Packaging",
      color: "#7c3aed",
      icon: "package",
      sortOrder: 4,
    },
    update: { name: "Packaging" },
  });

  const catCleaning = await prisma.category.upsert({
    where: { id: `cat-${tenant.id}-cleaning` },
    create: {
      id: `cat-${tenant.id}-cleaning`,
      tenantId: tenant.id,
      name: "Cleaning & Janitorial",
      color: "#0891b2",
      icon: "sparkles",
      sortOrder: 5,
    },
    update: { name: "Cleaning & Janitorial" },
  });

  // Sub-categories
  const catLaptops = await prisma.category.upsert({
    where: { id: `cat-${tenant.id}-laptops` },
    create: {
      id: `cat-${tenant.id}-laptops`,
      tenantId: tenant.id,
      name: "Laptops & Computers",
      parentId: catElectronics.id,
      color: "#1d4ed8",
      sortOrder: 1,
    },
    update: { name: "Laptops & Computers" },
  });

  const catPeripherals = await prisma.category.upsert({
    where: { id: `cat-${tenant.id}-peripherals` },
    create: {
      id: `cat-${tenant.id}-peripherals`,
      tenantId: tenant.id,
      name: "Peripherals",
      parentId: catElectronics.id,
      color: "#1d4ed8",
      sortOrder: 2,
    },
    update: { name: "Peripherals" },
  });

  console.info("Categories seeded.");

  // ── 7. Units ─────────────────────────────────────────────────────────────────
  console.info("Seeding units...");

  const unitPCS = await prisma.unit.upsert({
    where: { tenantId_abbreviation: { tenantId: tenant.id, abbreviation: "PCS" } },
    create: { tenantId: tenant.id, name: "Pieces", abbreviation: "PCS" },
    update: { name: "Pieces" },
  });

  const unitBOX = await prisma.unit.upsert({
    where: { tenantId_abbreviation: { tenantId: tenant.id, abbreviation: "BOX" } },
    create: { tenantId: tenant.id, name: "Box", abbreviation: "BOX" },
    update: { name: "Box" },
  });

  const unitKG = await prisma.unit.upsert({
    where: { tenantId_abbreviation: { tenantId: tenant.id, abbreviation: "KG" } },
    create: { tenantId: tenant.id, name: "Kilogram", abbreviation: "KG" },
    update: { name: "Kilogram" },
  });

  const unitL = await prisma.unit.upsert({
    where: { tenantId_abbreviation: { tenantId: tenant.id, abbreviation: "L" } },
    create: { tenantId: tenant.id, name: "Litre", abbreviation: "L" },
    update: { name: "Litre" },
  });

  const unitRLL = await prisma.unit.upsert({
    where: { tenantId_abbreviation: { tenantId: tenant.id, abbreviation: "RLL" } },
    create: { tenantId: tenant.id, name: "Roll", abbreviation: "RLL" },
    update: { name: "Roll" },
  });

  console.info("Units seeded.");

  // ── 8. Suppliers ─────────────────────────────────────────────────────────────
  console.info("Seeding suppliers...");

  const supplierTechPro = await prisma.supplier.upsert({
    where: { tenantId_code: { tenantId: tenant.id, code: "SUP-TECHPRO" } },
    create: {
      tenantId: tenant.id,
      name: "TechPro Distribution Inc.",
      code: "SUP-TECHPRO",
      email: "orders@techprodist.com",
      phone: "+1-800-555-0101",
      address: "500 Silicon Ave",
      city: "San Jose",
      country: "US",
      contactName: "Maria Chen",
      paymentTerms: "NET30",
      leadTimeDays: 7,
      rating: 5,
      isActive: true,
    },
    update: { name: "TechPro Distribution Inc.", isActive: true },
  });

  const supplierOfficeMax = await prisma.supplier.upsert({
    where: { tenantId_code: { tenantId: tenant.id, code: "SUP-OFFMAX" } },
    create: {
      tenantId: tenant.id,
      name: "Office Max Wholesale",
      code: "SUP-OFFMAX",
      email: "procurement@officemaxwhl.com",
      phone: "+1-800-555-0202",
      address: "123 Supply Chain Blvd",
      city: "Chicago",
      country: "US",
      contactName: "David Park",
      paymentTerms: "NET45",
      leadTimeDays: 5,
      rating: 4,
      isActive: true,
    },
    update: { name: "Office Max Wholesale", isActive: true },
  });

  const supplierIndustrials = await prisma.supplier.upsert({
    where: { tenantId_code: { tenantId: tenant.id, code: "SUP-INDUST" } },
    create: {
      tenantId: tenant.id,
      name: "Industrial Supply Corp",
      code: "SUP-INDUST",
      email: "sales@industrialsupplycorp.com",
      phone: "+1-800-555-0303",
      address: "789 Industrial Pkwy",
      city: "Houston",
      country: "US",
      contactName: "Tom Williams",
      paymentTerms: "NET60",
      leadTimeDays: 10,
      rating: 4,
      isActive: true,
    },
    update: { name: "Industrial Supply Corp", isActive: true },
  });

  console.info("Suppliers seeded.");

  // ── 9. Products (20+) ────────────────────────────────────────────────────────
  console.info("Seeding products...");

  const productDefs = [
    // Electronics - Laptops
    {
      name: "Dell Latitude 5540 Laptop",
      sku: "ELEC-LAP-001",
      barcode: "8901234567001",
      categoryId: catLaptops.id,
      unitId: unitPCS.id,
      description: "14-inch business laptop, Intel Core i7, 16GB RAM, 512GB SSD",
      reorderPoint: 5,
      reorderQty: 10,
      leadTimeDays: 14,
      costMethod: CostMethod.FIFO,
      standardCost: 850.0,
      weight: 1.6,
      weightUnit: "kg",
      tags: ["laptop", "dell", "business"],
    },
    {
      name: 'HP EliteBook 840 G10 14"',
      sku: "ELEC-LAP-002",
      barcode: "8901234567002",
      categoryId: catLaptops.id,
      unitId: unitPCS.id,
      description: "14-inch ultrabook, Intel Core i5, 16GB RAM, 256GB SSD",
      reorderPoint: 5,
      reorderQty: 10,
      leadTimeDays: 14,
      costMethod: CostMethod.FIFO,
      standardCost: 720.0,
      weight: 1.4,
      weightUnit: "kg",
      tags: ["laptop", "hp", "business"],
    },
    {
      name: "MacBook Pro 14-inch M3",
      sku: "ELEC-LAP-003",
      barcode: "8901234567003",
      categoryId: catLaptops.id,
      unitId: unitPCS.id,
      description: "Apple MacBook Pro 14-inch, M3 chip, 16GB unified memory, 512GB SSD",
      reorderPoint: 3,
      reorderQty: 6,
      leadTimeDays: 7,
      costMethod: CostMethod.FIFO,
      standardCost: 1550.0,
      weight: 1.55,
      weightUnit: "kg",
      tags: ["laptop", "apple", "macbook"],
    },
    // Electronics - Peripherals
    {
      name: "Logitech MX Master 3 Mouse",
      sku: "ELEC-PER-001",
      barcode: "8901234567010",
      categoryId: catPeripherals.id,
      unitId: unitPCS.id,
      description: "Advanced wireless mouse for professionals",
      reorderPoint: 20,
      reorderQty: 50,
      leadTimeDays: 5,
      costMethod: CostMethod.WEIGHTED_AVERAGE,
      standardCost: 45.0,
      weight: 0.14,
      weightUnit: "kg",
      tags: ["mouse", "logitech", "wireless"],
    },
    {
      name: "Dell 27\" 4K USB-C Monitor",
      sku: "ELEC-MON-001",
      barcode: "8901234567011",
      categoryId: catPeripherals.id,
      unitId: unitPCS.id,
      description: "27-inch 4K IPS monitor with USB-C 90W Power Delivery",
      reorderPoint: 5,
      reorderQty: 10,
      leadTimeDays: 10,
      costMethod: CostMethod.FIFO,
      standardCost: 380.0,
      weight: 5.8,
      weightUnit: "kg",
      tags: ["monitor", "dell", "4k"],
    },
    {
      name: "Jabra Evolve2 85 Headset",
      sku: "ELEC-AUD-001",
      barcode: "8901234567012",
      categoryId: catPeripherals.id,
      unitId: unitPCS.id,
      description: "Wireless ANC headset, professional UC certified",
      reorderPoint: 10,
      reorderQty: 20,
      leadTimeDays: 7,
      costMethod: CostMethod.WEIGHTED_AVERAGE,
      standardCost: 220.0,
      weight: 0.34,
      weightUnit: "kg",
      tags: ["headset", "jabra", "wireless", "anc"],
    },
    {
      name: "Anker 8-Port USB-C Hub",
      sku: "ELEC-HUB-001",
      barcode: "8901234567013",
      categoryId: catPeripherals.id,
      unitId: unitPCS.id,
      description: "USB-C Hub with HDMI 4K, 3x USB 3.0, SD, PD 100W",
      reorderPoint: 15,
      reorderQty: 40,
      leadTimeDays: 5,
      costMethod: CostMethod.WEIGHTED_AVERAGE,
      standardCost: 38.0,
      weight: 0.12,
      weightUnit: "kg",
      tags: ["hub", "usb-c", "anker"],
    },
    // Office Supplies
    {
      name: "Copy Paper A4 80gsm (Box of 5 Reams)",
      sku: "OFF-PAP-001",
      barcode: "8901234567020",
      categoryId: catOffice.id,
      unitId: unitBOX.id,
      description: "Premium white copy paper, 80gsm, 500 sheets per ream",
      reorderPoint: 50,
      reorderQty: 200,
      leadTimeDays: 3,
      costMethod: CostMethod.WEIGHTED_AVERAGE,
      standardCost: 24.0,
      weight: 12.5,
      weightUnit: "kg",
      tags: ["paper", "a4", "office"],
    },
    {
      name: "Staples Heavy Duty (Box 1000)",
      sku: "OFF-STA-001",
      barcode: "8901234567021",
      categoryId: catOffice.id,
      unitId: unitBOX.id,
      description: "Heavy duty staples, 23/8, box of 1000",
      reorderPoint: 30,
      reorderQty: 100,
      leadTimeDays: 3,
      costMethod: CostMethod.WEIGHTED_AVERAGE,
      standardCost: 5.5,
      weight: 0.4,
      weightUnit: "kg",
      tags: ["staples", "stationery"],
    },
    {
      name: "BIC Cristal Ballpoint Pens (Box 50)",
      sku: "OFF-PEN-001",
      barcode: "8901234567022",
      categoryId: catOffice.id,
      unitId: unitBOX.id,
      description: "Medium point ballpoint pens, blue ink, box of 50",
      reorderPoint: 20,
      reorderQty: 80,
      leadTimeDays: 3,
      costMethod: CostMethod.WEIGHTED_AVERAGE,
      standardCost: 9.0,
      weight: 0.3,
      weightUnit: "kg",
      tags: ["pens", "bic", "stationery"],
    },
    {
      name: "Avery Labels A4 Sheet (Pack 100)",
      sku: "OFF-LAB-001",
      barcode: "8901234567023",
      categoryId: catOffice.id,
      unitId: unitBOX.id,
      description: "White self-adhesive labels, 63.5x38.1mm, 21 per sheet",
      reorderPoint: 30,
      reorderQty: 120,
      leadTimeDays: 5,
      costMethod: CostMethod.WEIGHTED_AVERAGE,
      standardCost: 18.5,
      weight: 1.2,
      weightUnit: "kg",
      tags: ["labels", "avery", "office"],
    },
    // MRO
    {
      name: "3M Safety Gloves Cut Level 5",
      sku: "MRO-GLV-001",
      barcode: "8901234567030",
      categoryId: catMRO.id,
      unitId: unitPCS.id,
      description: "Cut-resistant safety gloves, Level 5, size M",
      reorderPoint: 50,
      reorderQty: 200,
      leadTimeDays: 7,
      costMethod: CostMethod.WEIGHTED_AVERAGE,
      standardCost: 8.5,
      weight: 0.08,
      weightUnit: "kg",
      tags: ["safety", "gloves", "ppe"],
    },
    {
      name: "Safety Helmet Type I White",
      sku: "MRO-HLM-001",
      barcode: "8901234567031",
      categoryId: catMRO.id,
      unitId: unitPCS.id,
      description: "Hard hat Type I, ANSI/ISEA Z89.1 compliant, white",
      reorderPoint: 20,
      reorderQty: 60,
      leadTimeDays: 7,
      costMethod: CostMethod.WEIGHTED_AVERAGE,
      standardCost: 14.0,
      weight: 0.35,
      weightUnit: "kg",
      tags: ["safety", "helmet", "ppe"],
    },
    {
      name: "WD-40 Multi-Purpose 450ml",
      sku: "MRO-LUB-001",
      barcode: "8901234567032",
      categoryId: catMRO.id,
      unitId: unitPCS.id,
      description: "Multi-purpose lubricant spray, 450ml can",
      reorderPoint: 30,
      reorderQty: 100,
      leadTimeDays: 5,
      costMethod: CostMethod.WEIGHTED_AVERAGE,
      standardCost: 7.8,
      weight: 0.5,
      weightUnit: "kg",
      tags: ["lubricant", "wd40", "mro"],
    },
    {
      name: "AAA Alkaline Batteries (Pack 24)",
      sku: "MRO-BAT-001",
      barcode: "8901234567033",
      categoryId: catMRO.id,
      unitId: unitPCS.id,
      description: "AAA alkaline batteries, long-life, pack of 24",
      reorderPoint: 40,
      reorderQty: 150,
      leadTimeDays: 3,
      costMethod: CostMethod.WEIGHTED_AVERAGE,
      standardCost: 12.0,
      weight: 0.48,
      weightUnit: "kg",
      tags: ["batteries", "aaa", "mro"],
    },
    // Packaging
    {
      name: "Corrugated Box 300x200x150mm",
      sku: "PKG-BOX-001",
      barcode: "8901234567040",
      categoryId: catPackaging.id,
      unitId: unitPCS.id,
      description: "Single-wall corrugated shipping box, 300x200x150mm",
      reorderPoint: 200,
      reorderQty: 1000,
      leadTimeDays: 5,
      costMethod: CostMethod.WEIGHTED_AVERAGE,
      standardCost: 0.85,
      weight: 0.22,
      weightUnit: "kg",
      tags: ["box", "packaging", "corrugated"],
    },
    {
      name: 'Stretch Wrap Film 500mm x 300m Roll',
      sku: "PKG-WRP-001",
      barcode: "8901234567041",
      categoryId: catPackaging.id,
      unitId: unitRLL.id,
      description: "Clear stretch wrap pallet film, 500mm wide, 300m per roll",
      reorderPoint: 20,
      reorderQty: 80,
      leadTimeDays: 5,
      costMethod: CostMethod.WEIGHTED_AVERAGE,
      standardCost: 22.0,
      weight: 2.8,
      weightUnit: "kg",
      tags: ["stretch wrap", "pallet", "packaging"],
    },
    {
      name: "Bubble Wrap 1.2m x 100m Roll",
      sku: "PKG-BUB-001",
      barcode: "8901234567042",
      categoryId: catPackaging.id,
      unitId: unitRLL.id,
      description: "Small bubble wrap protective packing roll",
      reorderPoint: 15,
      reorderQty: 50,
      leadTimeDays: 5,
      costMethod: CostMethod.WEIGHTED_AVERAGE,
      standardCost: 35.0,
      weight: 3.2,
      weightUnit: "kg",
      tags: ["bubble wrap", "packaging", "protective"],
    },
    // Cleaning
    {
      name: "Industrial Floor Cleaner Concentrate 5L",
      sku: "CLN-FLR-001",
      barcode: "8901234567050",
      categoryId: catCleaning.id,
      unitId: unitL.id,
      hasExpiry: true,
      hasBatches: true,
      description: "Heavy-duty floor cleaner concentrate, 5-litre container",
      reorderPoint: 20,
      reorderQty: 80,
      leadTimeDays: 5,
      costMethod: CostMethod.FIFO,
      standardCost: 18.0,
      weight: 5.2,
      weightUnit: "kg",
      tags: ["cleaner", "floor", "industrial"],
    },
    {
      name: "Hand Sanitizer 500ml Pump",
      sku: "CLN-SAN-001",
      barcode: "8901234567051",
      categoryId: catCleaning.id,
      unitId: unitPCS.id,
      hasExpiry: true,
      hasBatches: true,
      description: "70% alcohol hand sanitizer with pump dispenser",
      reorderPoint: 50,
      reorderQty: 200,
      leadTimeDays: 5,
      costMethod: CostMethod.FIFO,
      standardCost: 4.5,
      weight: 0.55,
      weightUnit: "kg",
      tags: ["sanitizer", "hand", "hygiene"],
    },
    {
      name: "Microfiber Cleaning Cloths (Pack 10)",
      sku: "CLN-CLT-001",
      barcode: "8901234567052",
      categoryId: catCleaning.id,
      unitId: unitPCS.id,
      description: "Professional microfiber cleaning cloths, 40x40cm, pack of 10",
      reorderPoint: 20,
      reorderQty: 80,
      leadTimeDays: 5,
      costMethod: CostMethod.WEIGHTED_AVERAGE,
      standardCost: 11.0,
      weight: 0.4,
      weightUnit: "kg",
      tags: ["cleaning", "microfiber", "cloths"],
    },
  ];

  const products: Record<string, { id: string; sku: string }> = {};

  for (const p of productDefs) {
    const prod = await prisma.product.upsert({
      where: { tenantId_sku: { tenantId: tenant.id, sku: p.sku } },
      create: {
        tenantId: tenant.id,
        name: p.name,
        sku: p.sku,
        barcode: p.barcode,
        categoryId: p.categoryId,
        unitId: p.unitId,
        description: p.description,
        reorderPoint: p.reorderPoint,
        reorderQty: p.reorderQty,
        leadTimeDays: p.leadTimeDays,
        costMethod: p.costMethod,
        standardCost: p.standardCost,
        weight: p.weight,
        weightUnit: p.weightUnit,
        hasExpiry: (p as { hasExpiry?: boolean }).hasExpiry ?? false,
        hasBatches: (p as { hasBatches?: boolean }).hasBatches ?? false,
        tags: p.tags,
        isActive: true,
      },
      update: { name: p.name, isActive: true },
    });
    products[p.sku] = { id: prod.id, sku: prod.sku };
  }

  console.info(`Products seeded: ${Object.keys(products).length}`);

  // ── 10. Product-Supplier Links ───────────────────────────────────────────────
  console.info("Seeding product-supplier links...");

  const psLinks = [
    {
      productSku: "ELEC-LAP-001",
      supplierId: supplierTechPro.id,
      supplierSku: "TP-D5540-I7",
      unitCost: 820.0,
      isPreferred: true,
      leadTimeDays: 14,
    },
    {
      productSku: "ELEC-LAP-002",
      supplierId: supplierTechPro.id,
      supplierSku: "TP-HPE840-I5",
      unitCost: 695.0,
      isPreferred: true,
      leadTimeDays: 14,
    },
    {
      productSku: "ELEC-LAP-003",
      supplierId: supplierTechPro.id,
      supplierSku: "TP-MBP14-M3",
      unitCost: 1499.0,
      isPreferred: true,
      leadTimeDays: 7,
    },
    {
      productSku: "ELEC-PER-001",
      supplierId: supplierTechPro.id,
      supplierSku: "TP-LGT-MX3",
      unitCost: 42.0,
      isPreferred: true,
      leadTimeDays: 5,
    },
    {
      productSku: "ELEC-MON-001",
      supplierId: supplierTechPro.id,
      supplierSku: "TP-DELL27-4K",
      unitCost: 365.0,
      isPreferred: true,
      leadTimeDays: 10,
    },
    {
      productSku: "OFF-PAP-001",
      supplierId: supplierOfficeMax.id,
      supplierSku: "OM-A4-80G-B5",
      unitCost: 22.0,
      isPreferred: true,
      leadTimeDays: 3,
    },
    {
      productSku: "OFF-PEN-001",
      supplierId: supplierOfficeMax.id,
      supplierSku: "OM-BIC-BLU-50",
      unitCost: 8.0,
      isPreferred: true,
      leadTimeDays: 3,
    },
    {
      productSku: "MRO-GLV-001",
      supplierId: supplierIndustrials.id,
      supplierSku: "IS-3M-GLV-CL5-M",
      unitCost: 7.5,
      isPreferred: true,
      leadTimeDays: 7,
    },
    {
      productSku: "MRO-HLM-001",
      supplierId: supplierIndustrials.id,
      supplierSku: "IS-HH-T1-WHT",
      unitCost: 12.0,
      isPreferred: true,
      leadTimeDays: 7,
    },
  ];

  for (const link of psLinks) {
    const productId = products[link.productSku]?.id;
    if (!productId) continue;
    await prisma.productSupplier.upsert({
      where: { productId_supplierId: { productId, supplierId: link.supplierId } },
      create: {
        productId,
        supplierId: link.supplierId,
        tenantId: tenant.id,
        supplierSku: link.supplierSku,
        unitCost: link.unitCost,
        minOrderQty: 1,
        isPreferred: link.isPreferred,
        leadTimeDays: link.leadTimeDays,
      },
      update: { unitCost: link.unitCost, isPreferred: link.isPreferred },
    });
  }

  console.info("Product-supplier links seeded.");

  // ── 11. Stock Levels ─────────────────────────────────────────────────────────
  console.info("Seeding stock levels...");

  const stockData: Array<{
    sku: string;
    warehouseId: string;
    qtyOnHand: number;
    qtyOnOrder: number;
  }> = [
    { sku: "ELEC-LAP-001", warehouseId: whMain.id, qtyOnHand: 42, qtyOnOrder: 10 },
    { sku: "ELEC-LAP-001", warehouseId: whEast.id, qtyOnHand: 12, qtyOnOrder: 0 },
    { sku: "ELEC-LAP-002", warehouseId: whMain.id, qtyOnHand: 35, qtyOnOrder: 0 },
    { sku: "ELEC-LAP-002", warehouseId: whWest.id, qtyOnHand: 8, qtyOnOrder: 10 },
    { sku: "ELEC-LAP-003", warehouseId: whMain.id, qtyOnHand: 15, qtyOnOrder: 6 },
    { sku: "ELEC-PER-001", warehouseId: whMain.id, qtyOnHand: 120, qtyOnOrder: 50 },
    { sku: "ELEC-PER-001", warehouseId: whEast.id, qtyOnHand: 45, qtyOnOrder: 0 },
    { sku: "ELEC-MON-001", warehouseId: whMain.id, qtyOnHand: 28, qtyOnOrder: 10 },
    { sku: "ELEC-AUD-001", warehouseId: whMain.id, qtyOnHand: 55, qtyOnOrder: 0 },
    { sku: "ELEC-HUB-001", warehouseId: whMain.id, qtyOnHand: 88, qtyOnOrder: 40 },
    { sku: "OFF-PAP-001", warehouseId: whMain.id, qtyOnHand: 350, qtyOnOrder: 200 },
    { sku: "OFF-PAP-001", warehouseId: whEast.id, qtyOnHand: 120, qtyOnOrder: 0 },
    { sku: "OFF-STA-001", warehouseId: whMain.id, qtyOnHand: 180, qtyOnOrder: 0 },
    { sku: "OFF-PEN-001", warehouseId: whMain.id, qtyOnHand: 210, qtyOnOrder: 80 },
    { sku: "OFF-LAB-001", warehouseId: whMain.id, qtyOnHand: 90, qtyOnOrder: 0 },
    { sku: "MRO-GLV-001", warehouseId: whMain.id, qtyOnHand: 480, qtyOnOrder: 200 },
    { sku: "MRO-HLM-001", warehouseId: whMain.id, qtyOnHand: 75, qtyOnOrder: 0 },
    { sku: "MRO-LUB-001", warehouseId: whMain.id, qtyOnHand: 145, qtyOnOrder: 0 },
    { sku: "MRO-BAT-001", warehouseId: whMain.id, qtyOnHand: 320, qtyOnOrder: 150 },
    { sku: "PKG-BOX-001", warehouseId: whMain.id, qtyOnHand: 2400, qtyOnOrder: 1000 },
    { sku: "PKG-WRP-001", warehouseId: whMain.id, qtyOnHand: 60, qtyOnOrder: 0 },
    { sku: "PKG-BUB-001", warehouseId: whMain.id, qtyOnHand: 42, qtyOnOrder: 50 },
    { sku: "CLN-FLR-001", warehouseId: whMain.id, qtyOnHand: 85, qtyOnOrder: 80 },
    { sku: "CLN-SAN-001", warehouseId: whMain.id, qtyOnHand: 310, qtyOnOrder: 200 },
    { sku: "CLN-CLT-001", warehouseId: whMain.id, qtyOnHand: 120, qtyOnOrder: 0 },
  ];

  for (const sl of stockData) {
    const productId = products[sl.sku]?.id;
    if (!productId) continue;

    await prisma.stockLevel.upsert({
      where: {
        productId_variantId_warehouseId_locationId: {
          productId,
          variantId: null as unknown as string,
          warehouseId: sl.warehouseId,
          locationId: null as unknown as string,
        },
      },
      create: {
        productId,
        warehouseId: sl.warehouseId,
        tenantId: tenant.id,
        qtyOnHand: sl.qtyOnHand,
        qtyReserved: 0,
        qtyInTransit: 0,
        qtyOnOrder: sl.qtyOnOrder,
      },
      update: {
        qtyOnHand: sl.qtyOnHand,
        qtyOnOrder: sl.qtyOnOrder,
      },
    });
  }

  console.info("Stock levels seeded.");

  // ── 12. Opening Stock Movements ──────────────────────────────────────────────
  console.info("Seeding opening stock movements...");

  const openingMovements = [
    { sku: "ELEC-LAP-001", warehouseId: whMain.id, qty: 42, unitCost: 820.0 },
    { sku: "ELEC-LAP-002", warehouseId: whMain.id, qty: 35, unitCost: 695.0 },
    { sku: "ELEC-LAP-003", warehouseId: whMain.id, qty: 15, unitCost: 1499.0 },
    { sku: "ELEC-PER-001", warehouseId: whMain.id, qty: 120, unitCost: 42.0 },
    { sku: "ELEC-MON-001", warehouseId: whMain.id, qty: 28, unitCost: 365.0 },
    { sku: "OFF-PAP-001", warehouseId: whMain.id, qty: 350, unitCost: 22.0 },
    { sku: "OFF-STA-001", warehouseId: whMain.id, qty: 180, unitCost: 5.5 },
    { sku: "MRO-GLV-001", warehouseId: whMain.id, qty: 480, unitCost: 7.5 },
    { sku: "PKG-BOX-001", warehouseId: whMain.id, qty: 2400, unitCost: 0.85 },
    { sku: "CLN-SAN-001", warehouseId: whMain.id, qty: 310, unitCost: 4.5 },
  ];

  for (const mv of openingMovements) {
    const productId = products[mv.sku]?.id;
    if (!productId) continue;

    const exists = await prisma.stockMovement.findFirst({
      where: {
        tenantId: tenant.id,
        productId,
        warehouseId: mv.warehouseId,
        type: MovementType.OPENING,
      },
    });

    if (!exists) {
      await prisma.stockMovement.create({
        data: {
          tenantId: tenant.id,
          productId,
          warehouseId: mv.warehouseId,
          type: MovementType.OPENING,
          qty: mv.qty,
          unitCost: mv.unitCost,
          totalCost: mv.qty * mv.unitCost,
          notes: "Opening stock balance",
          createdBy: ownerUser.id,
        },
      });
    }
  }

  console.info("Opening stock movements seeded.");

  // ── 13. Sample Purchase Order ────────────────────────────────────────────────
  console.info("Seeding purchase order...");

  const poNumber = generatePoNumber(1);
  const existingPO = await prisma.purchaseOrder.findUnique({
    where: { tenantId_poNumber: { tenantId: tenant.id, poNumber } },
  });

  if (!existingPO) {
    const laptopId = products["ELEC-LAP-001"]?.id;
    const mouseId = products["ELEC-PER-001"]?.id;
    const monitorId = products["ELEC-MON-001"]?.id;

    if (laptopId && mouseId && monitorId) {
      const subtotal =
        10 * 820.0 + // 10 Dell Latitude laptops
        50 * 42.0 + // 50 Logitech mice
        10 * 365.0; // 10 Dell monitors
      const taxRate = 0.08;
      const taxAmount = subtotal * taxRate;
      const shippingCost = 120.0;
      const total = subtotal + taxAmount + shippingCost;

      await prisma.purchaseOrder.create({
        data: {
          tenantId: tenant.id,
          poNumber,
          supplierId: supplierTechPro.id,
          warehouseId: whMain.id,
          status: POStatus.CONFIRMED,
          expectedDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // +14 days
          subtotal,
          taxRate,
          taxAmount,
          shippingCost,
          total,
          notes: "Q2 electronics restock",
          internalNotes: "Priority order - stock levels running low on laptops",
          confirmedAt: new Date(),
          createdBy: ownerUser.id,
          items: {
            create: [
              {
                tenantId: tenant.id,
                productId: laptopId,
                description: "Dell Latitude 5540 Laptop",
                qtyOrdered: 10,
                qtyReceived: 0,
                unitCost: 820.0,
                subtotal: 10 * 820.0,
              },
              {
                tenantId: tenant.id,
                productId: mouseId,
                description: "Logitech MX Master 3 Mouse",
                qtyOrdered: 50,
                qtyReceived: 0,
                unitCost: 42.0,
                subtotal: 50 * 42.0,
              },
              {
                tenantId: tenant.id,
                productId: monitorId,
                description: 'Dell 27" 4K USB-C Monitor',
                qtyOrdered: 10,
                qtyReceived: 0,
                unitCost: 365.0,
                subtotal: 10 * 365.0,
              },
            ],
          },
        },
      });

      console.info(`Purchase order ${poNumber} created.`);
    }
  } else {
    console.info(`Purchase order ${poNumber} already exists, skipping.`);
  }

  // ── 14. Sample Stock Transfer ────────────────────────────────────────────────
  console.info("Seeding stock transfer...");

  const transferNumber = "TR-2024-00001";
  const existingTransfer = await prisma.stockTransfer.findUnique({
    where: { tenantId_transferNumber: { tenantId: tenant.id, transferNumber } },
  });

  if (!existingTransfer) {
    const mouseProductId = products["ELEC-PER-001"]?.id;
    if (mouseProductId) {
      await prisma.stockTransfer.create({
        data: {
          tenantId: tenant.id,
          transferNumber,
          fromWarehouseId: whMain.id,
          toWarehouseId: whEast.id,
          status: "DRAFT",
          expectedDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
          notes: "Transfer surplus mouse stock to East Coast",
          createdBy: managerUser.id,
          items: {
            create: [
              {
                tenantId: tenant.id,
                productId: mouseProductId,
                qtyRequested: 30,
                qtySent: 0,
                qtyReceived: 0,
                notes: "Move excess stock from main warehouse",
              },
            ],
          },
        },
      });

      console.info(`Stock transfer ${transferNumber} created.`);
    }
  } else {
    console.info(`Stock transfer ${transferNumber} already exists, skipping.`);
  }

  // ── 15. Low Stock Alerts ─────────────────────────────────────────────────────
  console.info("Seeding alerts...");

  // Simulate a low-stock alert for laptops in West warehouse
  const laptopWestId = products["ELEC-LAP-002"]?.id;
  if (laptopWestId) {
    await prisma.alert.upsert({
      where: { id: `alrt-${tenant.id}-lowstock-elec-lap-002-west` },
      create: {
        id: `alrt-${tenant.id}-lowstock-elec-lap-002-west`,
        tenantId: tenant.id,
        type: "LOW_STOCK",
        productId: laptopWestId,
        warehouseId: whWest.id,
        threshold: 5,
        currentValue: 8,
        message: "HP EliteBook 840 stock is below reorder point at West Coast Satellite",
        status: "ACTIVE",
      },
      update: { status: "ACTIVE", currentValue: 8 },
    });
  }

  // Simulate a reorder alert for packaging boxes
  const boxId = products["PKG-BOX-001"]?.id;
  if (boxId) {
    await prisma.alert.upsert({
      where: { id: `alrt-${tenant.id}-reorder-pkg-box-001` },
      create: {
        id: `alrt-${tenant.id}-reorder-pkg-box-001`,
        tenantId: tenant.id,
        type: "REORDER",
        productId: boxId,
        warehouseId: whMain.id,
        threshold: 200,
        currentValue: 2400,
        message: "Corrugated Box 300x200x150mm: scheduled reorder point approaching",
        status: "ACTIVE",
      },
      update: { status: "ACTIVE" },
    });
  }

  console.info("Alerts seeded.");

  // ── 16. Audit Logs ───────────────────────────────────────────────────────────
  console.info("Seeding audit logs...");

  const auditEntries = await prisma.auditLog.count({
    where: { tenantId: tenant.id },
  });

  if (auditEntries === 0) {
    await prisma.auditLog.createMany({
      data: [
        {
          tenantId: tenant.id,
          userId: ownerUser.id,
          action: "CREATE",
          entityType: "Tenant",
          entityId: tenant.id,
          newValue: { slug: "demo", plan: "GROWTH" },
          ipAddress: "127.0.0.1",
          userAgent: "seed-script/1.0",
        },
        {
          tenantId: tenant.id,
          userId: ownerUser.id,
          action: "CREATE",
          entityType: "Warehouse",
          entityId: whMain.id,
          newValue: { name: "Main Distribution Center", code: "WH-MAIN" },
          ipAddress: "127.0.0.1",
          userAgent: "seed-script/1.0",
        },
        {
          tenantId: tenant.id,
          userId: ownerUser.id,
          action: "CREATE",
          entityType: "PurchaseOrder",
          entityId: poNumber,
          newValue: { poNumber, status: "CONFIRMED" },
          ipAddress: "127.0.0.1",
          userAgent: "seed-script/1.0",
        },
      ],
    });
  }

  console.info("Audit logs seeded.");

  // ── Done ─────────────────────────────────────────────────────────────────────
  console.info("Seed completed successfully.");
  console.info(`
  Summary:
    - Plans:          ${plans.length}
    - Tenant:         ${tenant.slug}
    - Users:          2 (owner, manager)
    - Warehouses:     3 (Main, East, West)
    - Locations:      ${locationDefs.length}
    - Categories:     7
    - Units:          5
    - Suppliers:      3
    - Products:       ${productDefs.length}
    - Stock levels:   ${stockData.length}
    - PO:             ${poNumber}
    - Transfer:       ${transferNumber}
    - Alerts:         2
  `);
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exit(1);
  })
  .finally(() => {
    void prisma.$disconnect();
  });
