import { z } from "zod";

export const stockReceiveSchema = z.object({
  productId: z.string().cuid("Invalid product ID"),
  variantId: z.string().cuid("Invalid variant ID").optional().nullable(),
  warehouseId: z.string().cuid("Invalid warehouse ID"),
  locationId: z.string().cuid("Invalid location ID").optional().nullable(),
  qty: z
    .number()
    .positive("Quantity must be greater than 0")
    .multipleOf(0.001, "Quantity supports up to 3 decimal places"),
  unitCost: z
    .number()
    .min(0, "Unit cost must be >= 0"),
  batchNumber: z.string().max(100).trim().optional().nullable(),
  lotNumber: z.string().max(100).trim().optional().nullable(),
  expiryDate: z
    .string()
    .datetime({ message: "Expiry date must be a valid ISO 8601 datetime" })
    .optional()
    .nullable(),
  notes: z.string().max(1000).trim().optional().nullable(),
  referenceId: z.string().max(255).trim().optional().nullable(),
  referenceType: z
    .enum(["PURCHASE_ORDER", "TRANSFER", "MANUAL", "RETURN", "ADJUSTMENT"])
    .optional()
    .nullable(),
});

export const stockIssueSchema = z.object({
  productId: z.string().cuid("Invalid product ID"),
  variantId: z.string().cuid("Invalid variant ID").optional().nullable(),
  warehouseId: z.string().cuid("Invalid warehouse ID"),
  locationId: z.string().cuid("Invalid location ID").optional().nullable(),
  batchId: z.string().cuid("Invalid batch ID").optional().nullable(),
  qty: z
    .number()
    .positive("Quantity must be greater than 0")
    .multipleOf(0.001, "Quantity supports up to 3 decimal places"),
  unitCost: z
    .number()
    .min(0, "Unit cost must be >= 0")
    .optional()
    .nullable(),
  notes: z.string().max(1000).trim().optional().nullable(),
  referenceId: z.string().max(255).trim().optional().nullable(),
  referenceType: z
    .enum(["SALE", "TRANSFER", "MANUAL", "RETURN", "ADJUSTMENT", "WASTE"])
    .optional()
    .nullable(),
});

export const stockAdjustSchema = z.object({
  productId: z.string().cuid("Invalid product ID"),
  variantId: z.string().cuid("Invalid variant ID").optional().nullable(),
  warehouseId: z.string().cuid("Invalid warehouse ID"),
  locationId: z.string().cuid("Invalid location ID").optional().nullable(),
  qty: z
    .number()
    .refine((v) => v !== 0, "Adjustment quantity cannot be zero")
    .multipleOf(0.001, "Quantity supports up to 3 decimal places"),
  reason: z
    .enum([
      "CYCLE_COUNT",
      "STOCKTAKE",
      "DAMAGE",
      "THEFT",
      "EXPIRY",
      "FOUND",
      "CORRECTION",
      "OTHER",
    ])
    .describe("Reason for stock adjustment"),
  notes: z.string().max(1000).trim().optional().nullable(),
});

export const stockTransferDispatchItemSchema = z.object({
  productId: z.string().cuid("Invalid product ID"),
  variantId: z.string().cuid("Invalid variant ID").optional().nullable(),
  batchId: z.string().cuid("Invalid batch ID").optional().nullable(),
  qtySent: z
    .number()
    .positive("Quantity sent must be greater than 0")
    .multipleOf(0.001, "Quantity supports up to 3 decimal places"),
});

export const stockTransferDispatchSchema = z.object({
  transferId: z.string().cuid("Invalid transfer ID"),
  items: z
    .array(stockTransferDispatchItemSchema)
    .min(1, "At least one item is required"),
});

export type StockReceiveInput = z.infer<typeof stockReceiveSchema>;
export type StockIssueInput = z.infer<typeof stockIssueSchema>;
export type StockAdjustInput = z.infer<typeof stockAdjustSchema>;
export type StockTransferDispatchInput = z.infer<typeof stockTransferDispatchSchema>;
