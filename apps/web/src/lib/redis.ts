import { Redis } from "ioredis";

const globalForRedis = global as unknown as { redis: Redis };

export const redis =
  globalForRedis.redis ||
  new Redis(process.env.UPSTASH_REDIS_URL!, {
    password: process.env.UPSTASH_REDIS_TOKEN,
    tls: process.env.NODE_ENV === "production" ? {} : undefined,
    maxRetriesPerRequest: 3,
  });

if (process.env.NODE_ENV !== "production") globalForRedis.redis = redis;

export const CACHE_KEYS = {
  stockLevel: (tenantId: string, productId: string, warehouseId: string) =>
    `ims:${tenantId}:stock:${productId}:${warehouseId}`,
  dashboardKPIs: (tenantId: string) => `ims:${tenantId}:dashboard:kpis`,
  tenantConfig: (tenantSlug: string) => `ims:tenant:${tenantSlug}`,
};

export const CACHE_TTL = {
  stockLevel: 30,
  dashboardKPIs: 30,
  tenantConfig: 300,
};
