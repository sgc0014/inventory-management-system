import { z } from "zod";

export const paginationSchema = z.object({
  page: z
    .string()
    .optional()
    .transform((val) => {
      if (val === undefined || val === "") return 1;
      const parsed = parseInt(val, 10);
      return isNaN(parsed) ? 1 : parsed;
    })
    .pipe(z.number().int().min(1, "Page must be >= 1"))
    .default("1"),
  limit: z
    .string()
    .optional()
    .transform((val) => {
      if (val === undefined || val === "") return 20;
      const parsed = parseInt(val, 10);
      return isNaN(parsed) ? 20 : parsed;
    })
    .pipe(z.number().int().min(1, "Limit must be >= 1").max(100, "Limit must be <= 100"))
    .default("20"),
  search: z
    .string()
    .max(255)
    .trim()
    .optional(),
  sortBy: z
    .string()
    .max(100)
    .trim()
    .optional(),
  sortDir: z
    .enum(["asc", "desc"])
    .optional()
    .default("asc"),
});

export const cursorPaginationSchema = z.object({
  cursor: z
    .string()
    .cuid("Invalid pagination cursor")
    .optional(),
  limit: z
    .string()
    .optional()
    .transform((val) => {
      if (val === undefined || val === "") return 20;
      const parsed = parseInt(val, 10);
      return isNaN(parsed) ? 20 : parsed;
    })
    .pipe(z.number().int().min(1).max(100, "Limit must be <= 100"))
    .default("20"),
});

// Type-safe pagination for use directly with number inputs (not query strings)
export const paginationInputSchema = z.object({
  page: z.number().int().min(1).optional().default(1),
  limit: z.number().int().min(1).max(100).optional().default(20),
  search: z.string().max(255).trim().optional(),
  sortBy: z.string().max(100).trim().optional(),
  sortDir: z.enum(["asc", "desc"]).optional().default("asc"),
});

export const cursorPaginationInputSchema = z.object({
  cursor: z.string().cuid().optional(),
  limit: z.number().int().min(1).max(100).optional().default(20),
});

export type PaginationInput = z.infer<typeof paginationInputSchema>;
export type CursorPaginationInput = z.infer<typeof cursorPaginationInputSchema>;

/** Helper to compute skip/take for Prisma from pagination params */
export function getPrismaSkipTake(page: number, limit: number) {
  return {
    skip: (page - 1) * limit,
    take: limit,
  };
}
