import "server-only";
import { and, count, eq, isNotNull, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";

/** Explicit, checkable unlock conditions. Evaluated on the server after learning events. */
export const ACHIEVEMENTS = ["first_step", "bookworm", "excellent", "course_done", "ai_explorer", "lab"] as const;
export type AchievementCode = (typeof ACHIEVEMENTS)[number];

export async function evaluateAchievements(userId: string): Promise<AchievementCode[]> {
  const [[completed], [perfect], [courseDone], [aiQuestions], [labs], existing] = await Promise.all([
    db.select({ n: count() }).from(schema.lessonProgress).where(and(eq(schema.lessonProgress.userId, userId), isNotNull(schema.lessonProgress.completedAt))),
    db
      .select({ n: count() })
      .from(schema.quizAttempts)
      .where(and(eq(schema.quizAttempts.learnerId, userId), eq(schema.quizAttempts.status, "submitted"), sql`${schema.quizAttempts.score} = ${schema.quizAttempts.total} and ${schema.quizAttempts.total} > 0`)),
    db.execute<{ n: number }>(sql`
      select count(*)::int as n from ${schema.enrollments} e
      where e.user_id = ${userId} and e.status = 'active'
        and (select count(*) from ${schema.lessons} l where l.course_id = e.course_id and l.status = 'published') > 0
        and not exists (
          select 1 from ${schema.lessons} l
          where l.course_id = e.course_id and l.status = 'published'
            and not exists (select 1 from ${schema.lessonProgress} p where p.lesson_id = l.id and p.user_id = ${userId} and p.completed_at is not null)
        )`),
    db
      .select({ n: count() })
      .from(schema.tutorMessages)
      .innerJoin(schema.tutorThreads, eq(schema.tutorThreads.id, schema.tutorMessages.threadId))
      .where(and(eq(schema.tutorThreads.userId, userId), eq(schema.tutorMessages.role, "user"))),
    db.select({ n: count() }).from(schema.pointEvents).where(and(eq(schema.pointEvents.userId, userId), eq(schema.pointEvents.reason, "lab_complete"))),
    db.select({ code: schema.userAchievements.code }).from(schema.userAchievements).where(eq(schema.userAchievements.userId, userId)),
  ]);

  const have = new Set(existing.map((e) => e.code));
  const earned: AchievementCode[] = [];
  const check = (code: AchievementCode, cond: boolean) => cond && !have.has(code) && earned.push(code);
  check("first_step", completed.n >= 1);
  check("bookworm", completed.n >= 5);
  check("excellent", perfect.n >= 1);
  check("course_done", Number(courseDone.n) >= 1);
  check("ai_explorer", aiQuestions.n >= 5);
  check("lab", labs.n >= 1);

  if (earned.length) {
    await db
      .insert(schema.userAchievements)
      .values(earned.map((code) => ({ userId, code })))
      .onConflictDoNothing();
  }
  return earned;
}
