import { z } from "zod";

export const transferItemRequestSchema = z.object({
  productId: z.string().cuid("Invalid product ID"),
  variantId: z.string().cuid("Invalid variant ID").optional().nullable(),
  batchId: z.string().cuid("Invalid batch ID").optional().nullable(),
  qtyRequested: z
    .number()
    .positive("Requested quantity must be greater than 0")
    .multipleOf(0.001, "Quantity supports up to 3 decimal places"),
});

export const transferCreateSchema = z
  .object({
    fromWarehouseId: z.string().cuid("Invalid source warehouse ID"),
    toWarehouseId: z.string().cuid("Invalid destination warehouse ID"),
    expectedDate: z
      .string()
      .datetime({ message: "Expected date must be a valid ISO 8601 datetime" })
      .optional()
      .nullable(),
    notes: z.string().max(2000).trim().optional().nullable(),
    items: z
      .array(transferItemRequestSchema)
      .min(1, "At least one item is required"),
  })
  .refine(
    (data) => data.fromWarehouseId !== data.toWarehouseId,
    {
      message: "Source and destination warehouses must be different",
      path: ["toWarehouseId"],
    }
  );

export const transferReceiveItemSchema = z.object({
  transferItemId: z.string().cuid("Invalid transfer item ID"),
  qtyReceived: z
    .number()
    .positive("Quantity received must be greater than 0")
    .multipleOf(0.001, "Quantity supports up to 3 decimal places"),
  locationId: z.string().cuid("Invalid location ID").optional().nullable(),
});

export const transferReceiveSchema = z.object({
  items: z
    .array(transferReceiveItemSchema)
    .min(1, "At least one item must be received"),
});

export type TransferItemRequestInput = z.infer<typeof transferItemRequestSchema>;
export type TransferCreateInput = z.infer<typeof transferCreateSchema>;
export type TransferReceiveItemInput = z.infer<typeof transferReceiveItemSchema>;
export type TransferReceiveInput = z.infer<typeof transferReceiveSchema>;
