import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getRedis } from "@/lib/redis";

export const dynamic = "force-dynamic";

async function withTimeout<T>(p: Promise<T>, ms: number) {
  return Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);
}

/**
 * Public health check: minimal on purpose (no hosts, versions, keys or error details).
 * - DB down → 503 "down" (the app cannot work)
 * - Redis down or not configured → 200 "degraded" (sessions fall back to PostgreSQL; AI requests are refused)
 */
export async function GET() {
  let dbOk = false;
  let redisOk = false;
  try {
    await withTimeout(db.execute(sql`select 1`), 2000);
    dbOk = true;
  } catch {}
  try {
    const r = getRedis();
    if (r) redisOk = (await withTimeout(r.ping(), 1000)) === "PONG";
  } catch {}
  const status = !dbOk ? "down" : redisOk ? "ok" : "degraded";
  return NextResponse.json({ status }, { status: dbOk ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
