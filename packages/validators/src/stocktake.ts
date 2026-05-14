import { z } from "zod";

export const stocktakeItemScopeSchema = z.object({
  productId: z.string().cuid("Invalid product ID"),
  variantId: z.string().cuid("Invalid variant ID").optional().nullable(),
  locationId: z.string().cuid("Invalid location ID").optional().nullable(),
  batchId: z.string().cuid("Invalid batch ID").optional().nullable(),
});

export const stocktakeCreateSchema = z.object({
  warehouseId: z.string().cuid("Invalid warehouse ID"),
  blindCount: z
    .boolean()
    .optional()
    .default(false)
    .describe(
      "When true, counters cannot see expected quantities (reduces bias)"
    ),
  items: z
    .array(stocktakeItemScopeSchema)
    .optional()
    .nullable()
    .describe(
      "Specific products/locations to count. When omitted, entire warehouse is counted."
    ),
});

export const stocktakeCountItemSchema = z.object({
  stocktakeItemId: z.string().cuid("Invalid stocktake item ID"),
  qtyCounted: z
    .number()
    .min(0, "Counted quantity must be >= 0")
    .multipleOf(0.001, "Quantity supports up to 3 decimal places"),
  notes: z.string().max(500).trim().optional().nullable(),
});

export const stocktakeCountSchema = z.object({
  items: z
    .array(stocktakeCountItemSchema)
    .min(1, "At least one item count is required"),
});

export type StocktakeItemScopeInput = z.infer<typeof stocktakeItemScopeSchema>;
export type StocktakeCreateInput = z.infer<typeof stocktakeCreateSchema>;
export type StocktakeCountItemInput = z.infer<typeof stocktakeCountItemSchema>;
export type StocktakeCountInput = z.infer<typeof stocktakeCountSchema>;
