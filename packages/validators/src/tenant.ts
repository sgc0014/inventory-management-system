import { z } from "zod";

export const tenantCreateSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(100, "Name must be at most 100 characters").trim(),
  slug: z
    .string()
    .min(2, "Slug must be at least 2 characters")
    .max(50, "Slug must be at most 50 characters")
    .toLowerCase()
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Slug must be lowercase alphanumeric with optional hyphens (no leading/trailing hyphens)"
    ),
  plan: z.enum(["FREE", "STARTER", "GROWTH", "ENTERPRISE"]),
});

export const tenantUpdateSchema = tenantCreateSchema
  .partial()
  .extend({
    logoUrl: z
      .string()
      .url("Must be a valid URL")
      .max(2048)
      .optional()
      .nullable(),
    primaryColor: z
      .string()
      .regex(/^#[0-9A-Fa-f]{6}$/, "Must be a valid hex color (e.g. #3B82F6)")
      .optional()
      .nullable(),
    timezone: z
      .string()
      .min(1)
      .max(64)
      .optional()
      .default("UTC"),
    currency: z
      .string()
      .length(3, "Currency must be a 3-letter ISO 4217 code (e.g. USD)")
      .toUpperCase()
      .optional()
      .default("USD"),
  });

export type TenantCreateInput = z.infer<typeof tenantCreateSchema>;
export type TenantUpdateInput = z.infer<typeof tenantUpdateSchema>;
