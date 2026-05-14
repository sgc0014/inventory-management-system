import { z } from "zod";

export const CostMethod = z.enum(["FIFO", "LIFO", "WEIGHTED_AVERAGE", "STANDARD"]);

export const productCreateSchema = z.object({
  name: z
    .string()
    .min(1, "Product name is required")
    .max(255, "Name must be at most 255 characters")
    .trim(),
  sku: z
    .string()
    .min(1, "SKU is required")
    .max(100, "SKU must be at most 100 characters")
    .trim()
    .toUpperCase(),
  barcode: z
    .string()
    .max(100)
    .trim()
    .optional()
    .nullable(),
  categoryId: z.string().cuid("Invalid category ID").optional().nullable(),
  unitId: z.string().cuid("Invalid unit ID").optional().nullable(),
  description: z.string().max(5000).trim().optional().nullable(),
  reorderPoint: z
    .number()
    .int("Reorder point must be an integer")
    .min(0, "Reorder point must be >= 0")
    .default(0),
  reorderQty: z
    .number()
    .int("Reorder quantity must be an integer")
    .min(0, "Reorder quantity must be >= 0")
    .default(0),
  leadTimeDays: z
    .number()
    .int("Lead time must be an integer number of days")
    .min(0, "Lead time must be >= 0")
    .default(0),
  hasExpiry: z.boolean().default(false),
  hasBatches: z.boolean().default(false),
  hasVariants: z.boolean().default(false),
  costMethod: CostMethod.default("WEIGHTED_AVERAGE"),
  weight: z
    .number()
    .positive("Weight must be positive")
    .optional()
    .nullable(),
  tags: z.array(z.string().max(50).trim()).default([]),
});

export const productUpdateSchema = productCreateSchema.partial();

export const productImportRowSchema = z.object({
  name: z.string().min(1, "Product name is required").max(255).trim(),
  sku: z.string().min(1, "SKU is required").max(100).trim().toUpperCase(),
  barcode: z.string().max(100).trim().optional(),
  category: z.string().max(100).trim().optional(),
  unit: z.string().max(50).trim().optional(),
  description: z.string().max(5000).trim().optional(),
  reorderPoint: z
    .union([z.number(), z.string()])
    .transform((val) => {
      const num = typeof val === "string" ? parseInt(val, 10) : val;
      if (isNaN(num)) throw new Error("reorderPoint must be a number");
      return num;
    })
    .pipe(z.number().int().min(0))
    .optional()
    .default(0),
  reorderQty: z
    .union([z.number(), z.string()])
    .transform((val) => {
      const num = typeof val === "string" ? parseInt(val, 10) : val;
      if (isNaN(num)) throw new Error("reorderQty must be a number");
      return num;
    })
    .pipe(z.number().int().min(0))
    .optional()
    .default(0),
  leadTimeDays: z
    .union([z.number(), z.string()])
    .transform((val) => {
      const num = typeof val === "string" ? parseInt(val, 10) : val;
      if (isNaN(num)) throw new Error("leadTimeDays must be a number");
      return num;
    })
    .pipe(z.number().int().min(0))
    .optional()
    .default(0),
  hasExpiry: z
    .union([z.boolean(), z.string()])
    .transform((val) => {
      if (typeof val === "boolean") return val;
      return ["true", "yes", "1"].includes(val.toLowerCase());
    })
    .optional()
    .default(false),
  hasBatches: z
    .union([z.boolean(), z.string()])
    .transform((val) => {
      if (typeof val === "boolean") return val;
      return ["true", "yes", "1"].includes(val.toLowerCase());
    })
    .optional()
    .default(false),
  costMethod: z
    .string()
    .transform((v) => v.toUpperCase())
    .pipe(CostMethod)
    .optional()
    .default("WEIGHTED_AVERAGE"),
  weight: z
    .union([z.number(), z.string()])
    .transform((val) => {
      if (val === "" || val === undefined || val === null) return undefined;
      const num = typeof val === "string" ? parseFloat(val) : val;
      if (isNaN(num)) throw new Error("weight must be a number");
      return num;
    })
    .pipe(z.number().positive().optional())
    .optional(),
  tags: z
    .union([z.array(z.string()), z.string()])
    .transform((val) => {
      if (Array.isArray(val)) return val;
      return val
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
    })
    .optional()
    .default([]),
});

export const productVariantSchema = z.object({
  name: z
    .string()
    .min(1, "Variant name is required")
    .max(255)
    .trim(),
  sku: z
    .string()
    .min(1, "Variant SKU is required")
    .max(100)
    .trim()
    .toUpperCase(),
  barcode: z.string().max(100).trim().optional().nullable(),
  attributes: z
    .record(z.string(), z.string())
    .refine(
      (obj) => Object.keys(obj).length > 0,
      "Variant must have at least one attribute (e.g. color, size)"
    ),
});

export type CostMethod = z.infer<typeof CostMethod>;
export type ProductCreateInput = z.infer<typeof productCreateSchema>;
export type ProductUpdateInput = z.infer<typeof productUpdateSchema>;
export type ProductImportRow = z.infer<typeof productImportRowSchema>;
export type ProductVariantInput = z.infer<typeof productVariantSchema>;
