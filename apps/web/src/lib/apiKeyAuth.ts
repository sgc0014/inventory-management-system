import { prisma } from "@ims/db";
import { redis } from "./redis";
import { createHash } from "crypto";
import { type NextRequest } from "next/server";

export interface ApiKeyContext {
  tenantId: string;
  scopes: string[];
  apiKeyId: string;
}

export async function validateApiKey(req: NextRequest): Promise<ApiKeyContext | null> {
  const authHeader = req.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return null;
  }
  const key = authHeader.replace("Bearer ", "").trim();
  const keyHash = createHash("sha256").update(key).digest("hex");

  // Rate limit check via Redis (sliding window, 1000 req/hour per key)
  const rateLimitKey = `ims:ratelimit:apikey:${keyHash}`;
  const requests = await redis.incr(rateLimitKey);
  if (requests === 1) await redis.expire(rateLimitKey, 3600);
  if (requests > 1000) {
    return null;
  }

  const apiKey = await prisma.apiKey.findUnique({
    where: { keyHash, isActive: true },
    include: { tenant: { select: { id: true, slug: true, isActive: true } } },
  });

  if (!apiKey || !apiKey.tenant.isActive) return null;
  if (apiKey.expiresAt && apiKey.expiresAt < new Date()) return null;

  await prisma.apiKey
    .update({
      where: { id: apiKey.id },
      data: { lastUsedAt: new Date() },
    })
    .catch(() => {});

  return { tenantId: apiKey.tenantId, scopes: apiKey.scopes, apiKeyId: apiKey.id };
}

export function hasScope(ctx: ApiKeyContext, scope: string): boolean {
  return ctx.scopes.includes(scope) || ctx.scopes.includes("*");
}
