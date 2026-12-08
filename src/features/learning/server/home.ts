import "server-only";
import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { Locale } from "@/lib/i18n/config";
import { pickTranslation } from "./content";

/** The course to continue: most recently touched enrollment, with its first unfinished lesson. */
export async function getContinueCourses(userId: string, locale: Locale, limit = 3) {
  const enrolled = await db
    .select({ course: schema.courses, updatedAt: schema.enrollments.updatedAt })
    .from(schema.enrollments)
    .innerJoin(schema.courses, eq(schema.courses.id, schema.enrollments.courseId))
    .where(and(eq(schema.enrollments.userId, userId), eq(schema.enrollments.status, "active"), eq(schema.courses.status, "published")))
    .orderBy(desc(schema.enrollments.updatedAt));
  if (!enrolled.length) return [];
  const courseIds = enrolled.map((e) => e.course.id);
  const [lessons, ctr, progress] = await Promise.all([
    db
      .select({ id: schema.lessons.id, courseId: schema.lessons.courseId, position: schema.lessons.position })
      .from(schema.lessons)
      .where(and(inArray(schema.lessons.courseId, courseIds), eq(schema.lessons.status, "published")))
      .orderBy(asc(schema.lessons.position)),
    db.select().from(schema.courseTranslations).where(inArray(schema.courseTranslations.courseId, courseIds)),
    db
      .select({ lessonId: schema.lessonProgress.lessonId, completedAt: schema.lessonProgress.completedAt, updatedAt: schema.lessonProgress.updatedAt })
      .from(schema.lessonProgress)
      .where(eq(schema.lessonProgress.userId, userId)),
  ]);
  const lessonIds = lessons.map((l) => l.id);
  const ltr = lessonIds.length
    ? await db
        .select({ lessonId: schema.lessonTranslations.lessonId, locale: schema.lessonTranslations.locale, title: schema.lessonTranslations.title })
        .from(schema.lessonTranslations)
        .where(inArray(schema.lessonTranslations.lessonId, lessonIds))
    : [];

  const items = enrolled.map(({ course }) => {
    const ls = lessons.filter((l) => l.courseId === course.id);
    const done = ls.filter((l) => progress.some((p) => p.lessonId === l.id && p.completedAt)).length;
    const next = ls.find((l) => !progress.some((p) => p.lessonId === l.id && p.completedAt));
    const lastTouch = Math.max(0, ...ls.map((l) => progress.find((p) => p.lessonId === l.id)?.updatedAt?.getTime() ?? 0));
    return {
      slug: course.slug,
      subject: course.subject,
      title: pickTranslation(ctr.filter((t) => t.courseId === course.id), locale, course.sourceLocale)?.title ?? course.slug,
      total: ls.length,
      done,
      nextLesson: next
        ? { id: next.id, title: pickTranslation(ltr.filter((t) => t.lessonId === next.id), locale, course.sourceLocale)?.title ?? "" }
        : null,
      lastTouch,
    };
  });
  return items.sort((a, b) => b.lastTouch - a.lastTouch).slice(0, limit);
}

export async function getLearnerProfile(userId: string) {
  const [p] = await db.select().from(schema.learnerProfiles).where(eq(schema.learnerProfiles.userId, userId)).limit(1);
  return p ?? null;
}

/** Open assignments in the learner's classes that have no submission yet. */
export async function getOpenAssignments(userId: string, locale: Locale) {
  const rows = await db
    .select({
      id: schema.assignments.id,
      title: schema.assignments.title,
      dueAt: schema.assignments.dueAt,
      lessonId: schema.assignments.lessonId,
      className: schema.classes.name,
    })
    .from(schema.assignments)
    .innerJoin(schema.classes, eq(schema.classes.id, schema.assignments.classId))
    .innerJoin(
      schema.classMemberships,
      and(eq(schema.classMemberships.classId, schema.classes.id), eq(schema.classMemberships.userId, userId), eq(schema.classMemberships.status, "active")),
    )
    .leftJoin(schema.submissions, and(eq(schema.submissions.assignmentId, schema.assignments.id), eq(schema.submissions.learnerId, userId)))
    .where(isNull(schema.submissions.id))
    .orderBy(asc(schema.assignments.dueAt))
    .limit(10);
  void locale;
  return rows;
}
