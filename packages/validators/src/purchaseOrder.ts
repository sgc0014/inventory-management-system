import { z } from "zod";

export const poItemSchema = z.object({
  productId: z.string().cuid("Invalid product ID"),
  variantId: z.string().cuid("Invalid variant ID").optional().nullable(),
  qtyOrdered: z
    .number()
    .positive("Quantity ordered must be greater than 0")
    .multipleOf(0.001, "Quantity supports up to 3 decimal places"),
  unitCost: z
    .number()
    .min(0, "Unit cost must be >= 0"),
  description: z.string().max(500).trim().optional().nullable(),
});

export const poCreateSchema = z.object({
  supplierId: z.string().cuid("Invalid supplier ID"),
  warehouseId: z.string().cuid("Invalid warehouse ID"),
  expectedDate: z
    .string()
    .datetime({ message: "Expected date must be a valid ISO 8601 datetime" })
    .optional()
    .nullable(),
  notes: z.string().max(2000).trim().optional().nullable(),
  items: z
    .array(poItemSchema)
    .min(1, "At least one line item is required"),
});

export const poUpdateSchema = z.object({
  expectedDate: z
    .string()
    .datetime({ message: "Expected date must be a valid ISO 8601 datetime" })
    .optional()
    .nullable(),
  notes: z.string().max(2000).trim().optional().nullable(),
  internalNotes: z.string().max(2000).trim().optional().nullable(),
});

export const poReceiveItemSchema = z.object({
  poItemId: z.string().cuid("Invalid PO item ID"),
  qtyReceived: z
    .number()
    .positive("Quantity received must be greater than 0")
    .multipleOf(0.001, "Quantity supports up to 3 decimal places"),
  batchNumber: z.string().max(100).trim().optional().nullable(),
  lotNumber: z.string().max(100).trim().optional().nullable(),
  expiryDate: z
    .string()
    .datetime({ message: "Expiry date must be a valid ISO 8601 datetime" })
    .optional()
    .nullable(),
  locationId: z.string().cuid("Invalid location ID").optional().nullable(),
});

export const poReceiveSchema = z.object({
  items: z
    .array(poReceiveItemSchema)
    .min(1, "At least one item must be received"),
});

export type PoItemInput = z.infer<typeof poItemSchema>;
export type PoCreateInput = z.infer<typeof poCreateSchema>;
export type PoUpdateInput = z.infer<typeof poUpdateSchema>;
export type PoReceiveItemInput = z.infer<typeof poReceiveItemSchema>;
export type PoReceiveInput = z.infer<typeof poReceiveSchema>;
