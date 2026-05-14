import { z } from "zod";

export const supplierCreateSchema = z.object({
  name: z
    .string()
    .min(1, "Supplier name is required")
    .max(255, "Name must be at most 255 characters")
    .trim(),
  code: z
    .string()
    .min(1, "Supplier code is required")
    .max(50, "Code must be at most 50 characters")
    .trim()
    .toUpperCase()
    .regex(
      /^[A-Z0-9_-]+$/,
      "Code must be uppercase alphanumeric (underscores and hyphens allowed)"
    ),
  email: z
    .string()
    .email("Must be a valid email address")
    .max(255)
    .toLowerCase()
    .optional()
    .nullable(),
  phone: z
    .string()
    .max(30)
    .trim()
    .regex(
      /^\+?[0-9\s\-().]{7,30}$/,
      "Must be a valid phone number"
    )
    .optional()
    .nullable(),
  address: z.string().max(500).trim().optional().nullable(),
  paymentTerms: z
    .string()
    .max(255)
    .trim()
    .optional()
    .nullable(),
  leadTimeDays: z
    .number()
    .int("Lead time must be an integer")
    .min(0, "Lead time must be >= 0")
    .default(0),
  rating: z
    .number()
    .int("Rating must be an integer")
    .min(1, "Rating must be at least 1")
    .max(5, "Rating must be at most 5")
    .optional()
    .nullable(),
});

export const supplierUpdateSchema = supplierCreateSchema.partial();

export type SupplierCreateInput = z.infer<typeof supplierCreateSchema>;
export type SupplierUpdateInput = z.infer<typeof supplierUpdateSchema>;
