import "server-only";
import { and, asc, desc, eq, inArray, or } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { Locale } from "@/lib/i18n/config";
import { pickTranslation } from "@/features/learning/server/content";

/** Everything the class teacher needs. Learners' shared needs only — never the full preference profile. */
export async function getClassDetail(classId: string, locale: Locale) {
  const members = await db
    .select({ userId: schema.user.id, name: schema.user.name, share: schema.accessibilityPreferences.shareWithTeachers })
    .from(schema.classMemberships)
    .innerJoin(schema.user, eq(schema.user.id, schema.classMemberships.userId))
    .leftJoin(schema.accessibilityPreferences, eq(schema.accessibilityPreferences.userId, schema.user.id))
    .where(and(eq(schema.classMemberships.classId, classId), eq(schema.classMemberships.status, "active")))
    .orderBy(asc(schema.user.name));

  const assignments = await db.select().from(schema.assignments).where(eq(schema.assignments.classId, classId)).orderBy(desc(schema.assignments.createdAt));
  const aIds = assignments.map((a) => a.id);
  const subs = aIds.length
    ? await db
        .select({ s: schema.submissions, score: schema.quizAttempts.score, total: schema.quizAttempts.total })
        .from(schema.submissions)
        .leftJoin(schema.quizAttempts, eq(schema.quizAttempts.id, schema.submissions.quizAttemptId))
        .where(inArray(schema.submissions.assignmentId, aIds))
    : [];
  const sIds = subs.map((x) => x.s.id);
  const feedback = sIds.length
    ? await db.select().from(schema.teacherFeedback).where(inArray(schema.teacherFeedback.submissionId, sIds)).orderBy(asc(schema.teacherFeedback.createdAt))
    : [];
  const lessonIds = [...new Set(assignments.map((a) => a.lessonId))];
  const ltr = lessonIds.length
    ? await db
        .select({ lessonId: schema.lessonTranslations.lessonId, locale: schema.lessonTranslations.locale, title: schema.lessonTranslations.title })
        .from(schema.lessonTranslations)
        .where(inArray(schema.lessonTranslations.lessonId, lessonIds))
    : [];

  return {
    members: members.map((m) => ({ userId: m.userId, name: m.name, needs: m.share ?? [] })),
    assignments: assignments.map((a) => ({
      ...a,
      lessonTitle: pickTranslation(ltr.filter((x) => x.lessonId === a.lessonId), locale)?.title ?? "",
      submissions: subs
        .filter((x) => x.s.assignmentId === a.id)
        .map((x) => ({ ...x.s, score: x.score, total: x.total, feedback: feedback.filter((f) => f.submissionId === x.s.id) })),
    })),
  };
}

/** Lessons a teacher may assign: published lessons of own courses (any course status) or of published courses. */
export async function getAssignableLessons(userId: string, locale: Locale) {
  const rows = await db
    .select({ id: schema.lessons.id, position: schema.lessons.position, courseId: schema.courses.id, sourceLocale: schema.courses.sourceLocale })
    .from(schema.lessons)
    .innerJoin(schema.courses, eq(schema.courses.id, schema.lessons.courseId))
    .where(and(eq(schema.lessons.status, "published"), or(eq(schema.courses.ownerId, userId), eq(schema.courses.status, "published"))))
    .orderBy(asc(schema.courses.createdAt), asc(schema.lessons.position));
  if (!rows.length) return [];
  const [ltr, ctr] = await Promise.all([
    db
      .select({ lessonId: schema.lessonTranslations.lessonId, locale: schema.lessonTranslations.locale, title: schema.lessonTranslations.title })
      .from(schema.lessonTranslations)
      .where(inArray(schema.lessonTranslations.lessonId, rows.map((r) => r.id))),
    db.select().from(schema.courseTranslations).where(inArray(schema.courseTranslations.courseId, [...new Set(rows.map((r) => r.courseId))])),
  ]);
  const byCourse = new Map<string, { course: string; lessons: { id: string; title: string }[] }>();
  for (const r of rows) {
    const course = pickTranslation(ctr.filter((c) => c.courseId === r.courseId), locale, r.sourceLocale)?.title ?? "";
    if (!byCourse.has(r.courseId)) byCourse.set(r.courseId, { course, lessons: [] });
    byCourse.get(r.courseId)!.lessons.push({ id: r.id, title: pickTranslation(ltr.filter((l) => l.lessonId === r.id), locale, r.sourceLocale)?.title ?? "" });
  }
  return [...byCourse.values()];
}
