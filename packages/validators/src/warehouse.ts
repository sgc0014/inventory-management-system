import { z } from "zod";

export const WarehouseType = z.enum(["MAIN", "SATELLITE", "THIRD_PARTY", "VIRTUAL"]);

export const warehouseCreateSchema = z.object({
  name: z
    .string()
    .min(1, "Name is required")
    .max(100, "Name must be at most 100 characters")
    .trim(),
  code: z
    .string()
    .min(1, "Code is required")
    .max(20, "Code must be at most 20 characters")
    .toUpperCase()
    .regex(
      /^[A-Z0-9_-]+$/,
      "Code must be uppercase alphanumeric (underscores and hyphens allowed)"
    ),
  address: z
    .string()
    .max(255)
    .trim()
    .optional()
    .nullable(),
  city: z
    .string()
    .max(100)
    .trim()
    .optional()
    .nullable(),
  country: z
    .string()
    .length(2, "Country must be a 2-letter ISO 3166-1 alpha-2 code (e.g. US)")
    .toUpperCase()
    .optional()
    .nullable(),
  type: WarehouseType,
  isDefault: z.boolean().optional().default(false),
});

export const warehouseUpdateSchema = warehouseCreateSchema.partial();

export type WarehouseCreateInput = z.infer<typeof warehouseCreateSchema>;
export type WarehouseUpdateInput = z.infer<typeof warehouseUpdateSchema>;
export type WarehouseType = z.infer<typeof WarehouseType>;
