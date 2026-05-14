import { z } from "zod";

export const UserRole = z.enum(["OWNER", "MANAGER", "STAFF", "VIEWER"]);

export const userInviteSchema = z.object({
  email: z
    .string()
    .email("Must be a valid email address")
    .max(255)
    .toLowerCase()
    .trim(),
  role: UserRole,
  warehouseAccess: z
    .array(z.string().cuid("Invalid warehouse ID"))
    .describe(
      "List of warehouse IDs the user can access. Empty array grants no warehouse access."
    ),
});

export const userUpdateSchema = z.object({
  role: UserRole.optional(),
  warehouseAccess: z
    .array(z.string().cuid("Invalid warehouse ID"))
    .optional(),
  isActive: z.boolean().optional(),
});

export type UserRole = z.infer<typeof UserRole>;
export type UserInviteInput = z.infer<typeof userInviteSchema>;
export type UserUpdateInput = z.infer<typeof userUpdateSchema>;
