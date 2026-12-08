import "server-only";
import Redis from "ioredis";

const globalForRedis = globalThis as unknown as { redis?: Redis | null };

/** Returns a shared Redis client, or null when REDIS_URL is not configured. */
export function getRedis(): Redis | null {
  if (globalForRedis.redis !== undefined) return globalForRedis.redis;
  const url = process.env.REDIS_URL;
  if (!url) {
    globalForRedis.redis = null;
    return null;
  }
  const client = new Redis(url, {
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    connectTimeout: 2000,
    lazyConnect: false,
  });
  // Errors are handled per call; avoid crashing the process or logging connection secrets.
  client.on("error", () => {});
  globalForRedis.redis = client;
  return client;
}

/**
 * Fixed-window rate limit. Fails closed: if Redis is unavailable the request is refused,
 * which only affects AI features — never course reading or saved results.
 */
export async function rateLimit(key: string, limit: number, windowSeconds: number) {
  const redis = getRedis();
  if (!redis) return { ok: false as const, reason: "unavailable" as const };
  try {
    const k = `rl:${key}`;
    const count = await redis.incr(k);
    if (count === 1) await redis.expire(k, windowSeconds);
    return count <= limit ? { ok: true as const } : { ok: false as const, reason: "limit" as const };
  } catch {
    return { ok: false as const, reason: "unavailable" as const };
  }
}
