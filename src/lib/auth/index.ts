import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db, schema } from "@/lib/db";
import { getRedis } from "@/lib/redis";
import type { SecondaryStorage } from "better-auth";

/**
 * Redis secondary storage for sessions. Every operation degrades safely:
 * a failed read returns null, and because sessions are also stored in PostgreSQL
 * (`storeSessionInDatabase`), Better Auth falls back to the database.
 * A cache failure can never grant access to another user.
 */
/** Per-process fallback counter used only while Redis is unreachable. */
const memoryCounters = new Map<string, { n: number; until: number }>();
function memoryIncrement(key: string, ttlSeconds: number) {
  const now = Date.now();
  const cur = memoryCounters.get(key);
  const next = cur && cur.until > now ? { n: cur.n + 1, until: cur.until } : { n: 1, until: now + ttlSeconds * 1000 };
  memoryCounters.set(key, next);
  if (memoryCounters.size > 10_000) for (const [k, v] of memoryCounters) if (v.until <= now) memoryCounters.delete(k);
  return next.n;
}

function redisStorage(): SecondaryStorage | undefined {
  const redis = getRedis();
  if (!redis) return undefined;
  const p = "ba:";
  return {
    async get(key) {
      try {
        return await redis.get(p + key);
      } catch {
        return null;
      }
    },
    async getAndDelete(key) {
      try {
        return await redis.getdel(p + key);
      } catch {
        return null;
      }
    },
    async increment(key, ttl) {
      const k = p + key;
      try {
        const n = await redis.incr(k);
        if (n === 1) await redis.expire(k, ttl);
        return n;
      } catch {
        // Redis is down: keep counting in this process, so sign-in still works and its rate limit still applies.
        return memoryIncrement(k, ttl);
      }
    },
    async set(key, value, ttl) {
      try {
        if (ttl) await redis.set(p + key, value, "EX", ttl);
        else await redis.set(p + key, value);
      } catch {
        /* database remains the source of truth */
      }
    },
    async delete(key) {
      try {
        await redis.del(p + key);
      } catch {
        /* ignore */
      }
    },
  };
}

export const auth = betterAuth({
  appName: "EduLab Campus",
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  secondaryStorage: redisStorage(),
  session: {
    storeSessionInDatabase: true,
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    autoSignIn: true,
  },
  rateLimit: { enabled: true, window: 60, max: 30 },
  advanced: {
    // Client IP for rate limiting comes from a header that OUR nginx overwrites
    // (`proxy_set_header X-Real-IP $remote_addr`). The app port must not be reachable directly.
    ipAddress: { ipAddressHeaders: (process.env.AUTH_IP_HEADER ?? "x-real-ip").split(",").map((h) => h.trim().toLowerCase()) },
    // Secure cookies in production. The single-computer launcher (http://localhost, no TLS) turns them off
    // with AUTH_SECURE_COOKIES=false; it binds the app to 127.0.0.1 only.
    useSecureCookies: process.env.AUTH_SECURE_COOKIES ? process.env.AUTH_SECURE_COOKIES === "true" : process.env.NODE_ENV === "production",
    defaultCookieAttributes: { sameSite: "lax", httpOnly: true },
  },
  databaseHooks: {
    user: {
      create: {
        // Every new account starts as a learner. Teacher and admin roles are granted only by trusted server code.
        async after(created) {
          await db.insert(schema.userRoles).values({ userId: created.id, role: "learner" }).onConflictDoNothing();
          await db.insert(schema.learnerProfiles).values({ userId: created.id }).onConflictDoNothing();
          await db.insert(schema.accessibilityPreferences).values({ userId: created.id }).onConflictDoNothing();
        },
      },
    },
  },
  plugins: [nextCookies()],
});

export type Auth = typeof auth;
