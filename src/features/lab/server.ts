import "server-only";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { CurrentUser } from "@/lib/auth/session";
import { canReadLesson } from "@/lib/permissions";

/** Finds the lab lesson the user may open: the requested one, else any readable lesson with this lab. */
export async function resolveLabLesson(user: CurrentUser, labKey: string, requested?: string | null) {
  if (requested) {
    const [l] = await db.select({ id: schema.lessons.id }).from(schema.lessons).where(and(eq(schema.lessons.id, requested), eq(schema.lessons.labKey, labKey))).limit(1);
    if (l && (await canReadLesson(user, l.id)).ok) return l.id;
  }
  const candidates = await db.select({ id: schema.lessons.id }).from(schema.lessons).where(and(eq(schema.lessons.labKey, labKey), eq(schema.lessons.status, "published")));
  for (const c of candidates) if ((await canReadLesson(user, c.id)).ok) return c.id;
  return null;
}
