import "server-only";
import { and, count, eq, isNotNull, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";

export const POINTS = { enroll: 20, lessonComplete: 50, quizCorrect: 10, labComplete: 30 } as const;

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Executor = typeof db | Tx;

/**
 * Inserts a unique point event. Returns the points actually granted (0 if this
 * (user, reason, refKey) was already rewarded). Safe under concurrency thanks to the unique index.
 */
export async function awardPoints(
  ex: Executor,
  userId: string,
  reason: "enroll" | "lesson_complete" | "quiz_correct" | "lab_complete",
  refKey: string,
  points: number,
) {
  if (points <= 0) return 0;
  const rows = await ex
    .insert(schema.pointEvents)
    .values({ userId, reason, refKey, points })
    .onConflictDoNothing({ target: [schema.pointEvents.userId, schema.pointEvents.reason, schema.pointEvents.refKey] })
    .returning({ points: schema.pointEvents.points });
  return rows[0]?.points ?? 0;
}

export async function getPointTotals(userId: string) {
  const [total] = await db
    .select({ total: sql<number>`coalesce(sum(${schema.pointEvents.points}), 0)::int` })
    .from(schema.pointEvents)
    .where(eq(schema.pointEvents.userId, userId));
  const [month] = await db
    .select({ total: sql<number>`coalesce(sum(${schema.pointEvents.points}), 0)::int` })
    .from(schema.pointEvents)
    .where(and(eq(schema.pointEvents.userId, userId), sql`${schema.pointEvents.createdAt} >= date_trunc('month', now())`));
  return { total: total.total, month: month.total };
}

export async function getLearningStats(userId: string) {
  const [[courses], [completed], [mastered], [quizzes], [achievements]] = await Promise.all([
    db.select({ n: count() }).from(schema.enrollments).where(and(eq(schema.enrollments.userId, userId), eq(schema.enrollments.status, "active"))),
    db.select({ n: count() }).from(schema.lessonProgress).where(and(eq(schema.lessonProgress.userId, userId), isNotNull(schema.lessonProgress.completedAt))),
    db.select({ n: count() }).from(schema.lessonProgress).where(and(eq(schema.lessonProgress.userId, userId), isNotNull(schema.lessonProgress.masteredAt))),
    db.select({ n: count() }).from(schema.quizAttempts).where(and(eq(schema.quizAttempts.learnerId, userId), eq(schema.quizAttempts.status, "submitted"))),
    db.select({ n: count() }).from(schema.userAchievements).where(eq(schema.userAchievements.userId, userId)),
  ]);
  return { courses: courses.n, completed: completed.n, mastered: mastered.n, quizzes: quizzes.n, achievements: achievements.n };
}
