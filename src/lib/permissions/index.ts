import "server-only";
import { and, eq, exists } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { CurrentUser } from "@/lib/auth/session";

/**
 * Lesson read access, decided on the server only.
 * - course owner and admins: always (including drafts)
 * - others: lesson published AND (course published and enrolled, OR member of a class that has an assignment on this lesson —
 *   a teacher may assign a published lesson of a course that is not yet in the public catalog, e.g. for a pilot group)
 */
export async function canReadLesson(user: CurrentUser, lessonId: string) {
  const [row] = await db
    .select({ lessonStatus: schema.lessons.status, courseStatus: schema.courses.status, ownerId: schema.courses.ownerId, courseId: schema.courses.id })
    .from(schema.lessons)
    .innerJoin(schema.courses, eq(schema.courses.id, schema.lessons.courseId))
    .where(eq(schema.lessons.id, lessonId))
    .limit(1);
  if (!row) return { ok: false as const, reason: "not_found" as const };
  if (row.ownerId === user.id || user.roles.includes("admin")) return { ok: true as const, courseId: row.courseId, isOwner: row.ownerId === user.id };
  if (row.lessonStatus !== "published") return { ok: false as const, reason: "not_found" as const };

  const [enrolled] = row.courseStatus !== "published" ? [] : await db
    .select({ id: schema.enrollments.id })
    .from(schema.enrollments)
    .where(and(eq(schema.enrollments.userId, user.id), eq(schema.enrollments.courseId, row.courseId), eq(schema.enrollments.status, "active")))
    .limit(1);
  if (enrolled) return { ok: true as const, courseId: row.courseId, isOwner: false };

  const [assigned] = await db
    .select({ id: schema.assignments.id })
    .from(schema.assignments)
    .where(
      and(
        eq(schema.assignments.lessonId, lessonId),
        exists(
          db
            .select()
            .from(schema.classMemberships)
            .where(
              and(
                eq(schema.classMemberships.classId, schema.assignments.classId),
                eq(schema.classMemberships.userId, user.id),
                eq(schema.classMemberships.status, "active"),
              ),
            ),
        ),
      ),
    )
    .limit(1);
  if (assigned) return { ok: true as const, courseId: row.courseId, isOwner: false };
  if (row.courseStatus !== "published") return { ok: false as const, reason: "not_found" as const };
  return { ok: false as const, reason: "not_enrolled" as const, courseId: row.courseId };
}

/** Class access: the class teacher, or an admin. */
export async function getOwnedClass(user: CurrentUser, classId: string) {
  const [cls] = await db.select().from(schema.classes).where(eq(schema.classes.id, classId)).limit(1);
  if (!cls) return null;
  if (cls.teacherId !== user.id && !user.roles.includes("admin")) return null;
  return cls;
}

export async function isClassMember(userId: string, classId: string) {
  const [m] = await db
    .select({ userId: schema.classMemberships.userId })
    .from(schema.classMemberships)
    .where(and(eq(schema.classMemberships.classId, classId), eq(schema.classMemberships.userId, userId), eq(schema.classMemberships.status, "active")))
    .limit(1);
  return !!m;
}
