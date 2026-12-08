import "server-only";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { CurrentUser } from "@/lib/auth/session";

export async function getOwnedCourse(user: CurrentUser, courseId: string) {
  const [c] = await db.select().from(schema.courses).where(eq(schema.courses.id, courseId)).limit(1);
  if (!c || (c.ownerId !== user.id && !user.roles.includes("admin"))) return null;
  return c;
}

export async function getOwnedLesson(user: CurrentUser, lessonId: string) {
  const [r] = await db
    .select({ lesson: schema.lessons, course: schema.courses })
    .from(schema.lessons)
    .innerJoin(schema.courses, eq(schema.courses.id, schema.lessons.courseId))
    .where(eq(schema.lessons.id, lessonId))
    .limit(1);
  if (!r || (r.course.ownerId !== user.id && !user.roles.includes("admin"))) return null;
  return r;
}

export async function notify(userId: string, kind: string, payload: Record<string, string> = {}) {
  await db.insert(schema.notifications).values({ userId, kind, payload });
}

export async function audit(actorId: string, action: string, targetType: string, targetId: string, details: Record<string, unknown> = {}) {
  await db.insert(schema.auditLogs).values({ actorId, action, targetType, targetId, details });
}

export async function getTeacherProfile(userId: string) {
  const [p] = await db.select().from(schema.teacherProfiles).where(eq(schema.teacherProfiles.userId, userId)).limit(1);
  return p ?? null;
}

export async function isApprovedTeacher(user: CurrentUser) {
  return user.roles.includes("teacher") || user.roles.includes("admin");
}

export async function lessonBelongsToCourse(lessonId: string, courseId: string) {
  const [l] = await db.select({ id: schema.lessons.id }).from(schema.lessons).where(and(eq(schema.lessons.id, lessonId), eq(schema.lessons.courseId, courseId))).limit(1);
  return !!l;
}
