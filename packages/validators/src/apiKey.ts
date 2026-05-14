import { z } from "zod";

export const apiKeyCreateSchema = z.object({
  name: z
    .string()
    .min(1, "API key name is required")
    .max(100, "Name must be at most 100 characters")
    .trim(),
  scopes: z
    .array(
      z
        .string()
        .regex(
          /^[a-z_]+:[a-z_]+$/,
          "Scope must be in format 'resource:action' (e.g. products:read)"
        )
    )
    .min(1, "At least one scope is required"),
  expiresAt: z
    .string()
    .datetime({ message: "Expiry must be a valid ISO 8601 datetime" })
    .refine(
      (val) => new Date(val) > new Date(),
      "Expiry date must be in the future"
    )
    .optional()
    .nullable(),
});

export const webhookCreateSchema = z.object({
  name: z
    .string()
    .min(1, "Webhook name is required")
    .max(100, "Name must be at most 100 characters")
    .trim(),
  url: z
    .string()
    .url("Must be a valid URL")
    .max(2048, "URL must be at most 2048 characters")
    .refine(
      (url) => url.startsWith("https://"),
      "Webhook URL must use HTTPS"
    ),
  events: z
    .array(
      z
        .string()
        .regex(
          /^[a-z_]+\.[a-z_.]+$/,
          "Event must be in format 'resource.action' (e.g. stock.movement.created)"
        )
    )
    .min(1, "At least one event is required"),
  isActive: z.boolean().optional().default(true),
});

export type ApiKeyCreateInput = z.infer<typeof apiKeyCreateSchema>;
export type WebhookCreateInput = z.infer<typeof webhookCreateSchema>;
