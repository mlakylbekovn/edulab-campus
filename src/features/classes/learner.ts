import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/lib/db";

/** Assignments on this lesson in the learner's active classes, with their own submission and feedback. */
export async function getMyAssignmentsForLesson(userId: string, lessonId: string) {
  const rows = await db
    .select({ a: schema.assignments, className: schema.classes.name, teacher: schema.user.name })
    .from(schema.assignments)
    .innerJoin(schema.classes, eq(schema.classes.id, schema.assignments.classId))
    .innerJoin(schema.user, eq(schema.user.id, schema.classes.teacherId))
    .innerJoin(
      schema.classMemberships,
      and(eq(schema.classMemberships.classId, schema.classes.id), eq(schema.classMemberships.userId, userId), eq(schema.classMemberships.status, "active")),
    )
    .where(eq(schema.assignments.lessonId, lessonId))
    .orderBy(asc(schema.assignments.createdAt));
  if (!rows.length) return [];
  const subs = await db
    .select()
    .from(schema.submissions)
    .where(and(eq(schema.submissions.learnerId, userId), inArray(schema.submissions.assignmentId, rows.map((r) => r.a.id))));
  const fb = subs.length
    ? await db
        .select({ submissionId: schema.teacherFeedback.submissionId, text: schema.teacherFeedback.text, createdAt: schema.teacherFeedback.createdAt })
        .from(schema.teacherFeedback)
        .where(inArray(schema.teacherFeedback.submissionId, subs.map((s) => s.id)))
        .orderBy(asc(schema.teacherFeedback.createdAt))
    : [];
  return rows.map((r) => {
    const sub = subs.find((s) => s.assignmentId === r.a.id) ?? null;
    return {
      id: r.a.id,
      title: r.a.title,
      instructions: r.a.instructions,
      format: r.a.format,
      dueAt: r.a.dueAt?.toISOString() ?? null,
      className: r.className,
      teacher: r.teacher,
      submission: sub ? { text: sub.text, status: sub.status } : null,
      feedback: sub ? fb.filter((f) => f.submissionId === sub.id).map((f) => f.text) : [],
    };
  });
}
export type MyAssignment = Awaited<ReturnType<typeof getMyAssignmentsForLesson>>[number];
