import Redis from "ioredis";

/** Resets local AI rate-limit counters so repeated local runs start fresh. Never point this at production. */
export default async function globalSetup() {
  const url = process.env.REDIS_URL ?? "redis://localhost:6379";
  if (!/localhost|127\.0\.0\.1/.test(url)) throw new Error("e2e global setup refuses to touch a non-local Redis");
  const redis = new Redis(url, { lazyConnect: true, maxRetriesPerRequest: 1 });
  try {
    await redis.connect();
    const keys = await redis.keys("rl:*");
    if (keys.length) await redis.del(...keys);
  } catch {
    /* no Redis locally: AI limits fail closed and AI tests will report it */
  } finally {
    redis.disconnect();
  }
}
