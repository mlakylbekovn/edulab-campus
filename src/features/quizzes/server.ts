import "server-only";
import { generateText } from "ai";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { CurrentUser } from "@/lib/auth/session";
import { AI_LIMITS, getModel } from "@/lib/ai/provider";
import { buildQuizPrompt } from "@/lib/ai/rules";
import type { Locale } from "@/lib/i18n/config";
import { extractJson, generatedQuizSchema, groundedInLesson, type GeneratedQuiz } from "@/lib/validation/quiz";
import { awardPoints, POINTS } from "@/features/learning/server/points";
import { evaluateAchievements } from "@/features/learning/server/achievements";
import { isClassMember } from "@/lib/permissions";

export const MASTERY_THRESHOLD = 4; // of 5

/** Public question shape: never contains the answer key. */
export type PublicQuestion = { id: string; position: number; prompt: string; options: string[] };

/** Asks the model for a quiz and validates it. Up to 3 tries, then a clear failure. */
export async function generateValidatedQuiz(locale: Locale, level: string, lessonText: string): Promise<GeneratedQuiz | null> {
  const model = getModel();
  if (!model) return null;
  const { system, prompt } = buildQuizPrompt(locale, level, lessonText);
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const { text } = await generateText({ model, system, prompt, temperature: 0.3, maxOutputTokens: 2500, timeout: AI_LIMITS.quizTimeoutMs });
      const parsed = generatedQuizSchema.safeParse(extractJson(text));
      if (parsed.success && groundedInLesson(parsed.data, lessonText)) return parsed.data;
    } catch {
      /* retry */
    }
  }
  return null;
}

/** Resolves the reward block. For an assignment the learner must belong to its class and the lesson must match. */
export async function resolveRewardKey(user: CurrentUser, lessonId: string, assignmentId: string | null) {
  if (!assignmentId) return { ok: true as const, rewardKey: `quiz:lesson:${lessonId}`, assignmentId: null };
  const [a] = await db.select().from(schema.assignments).where(eq(schema.assignments.id, assignmentId)).limit(1);
  if (!a || a.lessonId !== lessonId || !(await isClassMember(user.id, a.classId))) return { ok: false as const };
  return { ok: true as const, rewardKey: `quiz:assignment:${assignmentId}`, assignmentId };
}

export async function storeQuiz(args: {
  lessonId: string;
  assignmentId: string | null;
  locale: Locale;
  level: string;
  lessonVersion: number;
  userId: string;
  rewardKey: string;
  quiz: GeneratedQuiz;
}) {
  return db.transaction(async (tx) => {
    const [q] = await tx
      .insert(schema.quizzes)
      .values({
        lessonId: args.lessonId,
        assignmentId: args.assignmentId,
        locale: args.locale,
        level: args.level,
        lessonVersion: args.lessonVersion,
        createdBy: args.userId,
        source: "ai",
        rewardKey: args.rewardKey,
      })
      .returning({ id: schema.quizzes.id });
    const questions = await tx
      .insert(schema.quizQuestions)
      .values(
        args.quiz.questions.map((qq, i) => ({
          quizId: q.id,
          position: i + 1,
          prompt: qq.prompt,
          options: qq.options,
          correctIndex: qq.correctIndex,
          explanation: qq.explanation,
        })),
      )
      .returning({ id: schema.quizQuestions.id, position: schema.quizQuestions.position, prompt: schema.quizQuestions.prompt, options: schema.quizQuestions.options });
    return { quizId: q.id, questions: questions.sort((a, b) => a.position - b.position) };
  });
}

/** Creates the next attempt number for this learner on this quiz. Unique (quiz, learner, attempt_no). */
export async function createAttempt(quizId: string, learnerId: string) {
  for (let i = 0; i < 3; i++) {
    const [{ max }] = await db
      .select({ max: sql<number>`coalesce(max(${schema.quizAttempts.attemptNo}), 0)::int` })
      .from(schema.quizAttempts)
      .where(and(eq(schema.quizAttempts.quizId, quizId), eq(schema.quizAttempts.learnerId, learnerId)));
    const rows = await db
      .insert(schema.quizAttempts)
      .values({ quizId, learnerId, attemptNo: max + 1 })
      .onConflictDoNothing()
      .returning({ id: schema.quizAttempts.id, attemptNo: schema.quizAttempts.attemptNo });
    if (rows[0]) return rows[0];
  }
  throw new Error("attempt conflict");
}

export async function getPublicQuestions(quizId: string): Promise<PublicQuestion[]> {
  return db
    .select({ id: schema.quizQuestions.id, position: schema.quizQuestions.position, prompt: schema.quizQuestions.prompt, options: schema.quizQuestions.options })
    .from(schema.quizQuestions)
    .where(eq(schema.quizQuestions.quizId, quizId))
    .orderBy(asc(schema.quizQuestions.position));
}

export type AttemptResult = {
  attemptId: string;
  attemptNo: number;
  score: number;
  total: number;
  pointsAwarded: number;
  alreadyRewarded: boolean;
  mastered: boolean;
  achievements: string[];
  review: {
    questionId: string;
    prompt: string;
    options: string[];
    selectedIndex: number | null;
    correctIndex: number;
    isCorrect: boolean;
    explanation: string;
  }[];
};

/** Result of a submitted attempt, readable by its owner only (teachers use separate, permission-checked views). */
export async function getAttemptResult(attemptId: string, learnerId: string, extra?: Partial<AttemptResult>): Promise<AttemptResult | null> {
  const [a] = await db
    .select({ attempt: schema.quizAttempts, rewardKey: schema.quizzes.rewardKey })
    .from(schema.quizAttempts)
    .innerJoin(schema.quizzes, eq(schema.quizzes.id, schema.quizAttempts.quizId))
    .where(and(eq(schema.quizAttempts.id, attemptId), eq(schema.quizAttempts.learnerId, learnerId)))
    .limit(1);
  if (!a || a.attempt.status !== "submitted") return null;
  const [questions, answers] = await Promise.all([
    db.select().from(schema.quizQuestions).where(eq(schema.quizQuestions.quizId, a.attempt.quizId)).orderBy(asc(schema.quizQuestions.position)),
    db.select().from(schema.quizAnswers).where(eq(schema.quizAnswers.attemptId, attemptId)),
  ]);
  return {
    attemptId,
    attemptNo: a.attempt.attemptNo,
    score: a.attempt.score ?? 0,
    total: a.attempt.total ?? questions.length,
    pointsAwarded: 0,
    alreadyRewarded: true,
    mastered: (a.attempt.score ?? 0) >= MASTERY_THRESHOLD,
    achievements: [],
    review: questions.map((q) => {
      const ans = answers.find((x) => x.questionId === q.id);
      return {
        questionId: q.id,
        prompt: q.prompt,
        options: q.options,
        selectedIndex: ans?.selectedIndex ?? null,
        correctIndex: q.correctIndex,
        isCorrect: !!ans?.isCorrect,
        explanation: q.explanation,
      };
    }),
    ...extra,
  };
}

/**
 * Grades an attempt on the server. Idempotent: a repeated submit (same or different key) of an
 * already-submitted attempt returns the stored result and grants nothing new.
 * Points: +10 per correct answer, once per (learner, reward block) — the first submitted attempt counts.
 */
export async function submitAttempt(user: CurrentUser, attemptId: string, answers: { questionId: string; selectedIndex: number }[], idempotencyKey: string) {
  const [row] = await db
    .select({ attempt: schema.quizAttempts, quiz: schema.quizzes })
    .from(schema.quizAttempts)
    .innerJoin(schema.quizzes, eq(schema.quizzes.id, schema.quizAttempts.quizId))
    .where(eq(schema.quizAttempts.id, attemptId))
    .limit(1);
  if (!row || row.attempt.learnerId !== user.id) return { ok: false as const, status: 404, error: "not_found" };
  if (row.attempt.status === "submitted") {
    const r = await getAttemptResult(attemptId, user.id);
    return { ok: true as const, result: r! };
  }

  const questions = await db.select().from(schema.quizQuestions).where(eq(schema.quizQuestions.quizId, row.quiz.id));
  const qIds = new Set(questions.map((q) => q.id));
  if (answers.some((a) => !qIds.has(a.questionId))) return { ok: false as const, status: 400, error: "invalid" };
  const byQ = new Map(answers.map((a) => [a.questionId, a.selectedIndex]));
  const graded = questions.map((q) => {
    const sel = byQ.get(q.id);
    return { questionId: q.id, selectedIndex: sel ?? null, isCorrect: sel === q.correctIndex };
  });
  const score = graded.filter((g) => g.isCorrect).length;
  const total = questions.length;

  const outcome = await db.transaction(async (tx) => {
    // Guarded state transition: only one concurrent submit wins.
    const updated = await tx
      .update(schema.quizAttempts)
      .set({ status: "submitted", score, total, submittedAt: new Date(), idempotencyKey })
      .where(and(eq(schema.quizAttempts.id, attemptId), eq(schema.quizAttempts.status, "in_progress")))
      .returning({ id: schema.quizAttempts.id });
    if (!updated.length) return null;
    await tx.insert(schema.quizAnswers).values(graded.map((g) => ({ attemptId, ...g })));
    // Only the learner's first submitted attempt in this reward block counts (even if it scored 0),
    // whichever quiz generation or format was used. The unique point event is a second safety net.
    const [{ prior }] = await tx
      .select({ prior: sql<number>`count(*)::int` })
      .from(schema.quizAttempts)
      .innerJoin(schema.quizzes, eq(schema.quizzes.id, schema.quizAttempts.quizId))
      .where(
        and(
          eq(schema.quizAttempts.learnerId, user.id),
          eq(schema.quizAttempts.status, "submitted"),
          eq(schema.quizzes.rewardKey, row.quiz.rewardKey),
          sql`${schema.quizAttempts.id} <> ${attemptId}`,
        ),
      );
    const alreadyRewarded = prior > 0;
    const points = alreadyRewarded ? 0 : await awardPoints(tx, user.id, "quiz_correct", row.quiz.rewardKey, Math.min(score * POINTS.quizCorrect, 50));
    if (score >= MASTERY_THRESHOLD) {
      await tx
        .insert(schema.lessonProgress)
        .values({ userId: user.id, lessonId: row.quiz.lessonId, masteredAt: new Date() })
        .onConflictDoUpdate({
          target: [schema.lessonProgress.userId, schema.lessonProgress.lessonId],
          set: { masteredAt: sql`coalesce(${schema.lessonProgress.masteredAt}, now())`, updatedAt: new Date() },
        });
    }
    if (row.quiz.assignmentId) {
      await tx
        .insert(schema.submissions)
        .values({ assignmentId: row.quiz.assignmentId, learnerId: user.id, quizAttemptId: attemptId })
        .onConflictDoUpdate({
          target: [schema.submissions.assignmentId, schema.submissions.learnerId],
          set: { quizAttemptId: attemptId, submittedAt: new Date(), status: "submitted" },
        });
    }
    return { points, alreadyRewarded };
  });

  if (!outcome) {
    // Lost a race with a concurrent submit: return the stored result.
    const r = await getAttemptResult(attemptId, user.id);
    return r ? { ok: true as const, result: r } : { ok: false as const, status: 409, error: "conflict" };
  }
  const achievements = await evaluateAchievements(user.id);
  const result = await getAttemptResult(attemptId, user.id, {
    pointsAwarded: outcome.points,
    alreadyRewarded: outcome.alreadyRewarded,
    mastered: score >= MASTERY_THRESHOLD,
    achievements,
  });
  return { ok: true as const, result: result! };
}

export async function listMyAttempts(userId: string, lessonId: string) {
  const quizzes = await db.select({ id: schema.quizzes.id }).from(schema.quizzes).where(eq(schema.quizzes.lessonId, lessonId));
  if (!quizzes.length) return [];
  return db
    .select({
      attemptId: schema.quizAttempts.id,
      quizId: schema.quizAttempts.quizId,
      attemptNo: schema.quizAttempts.attemptNo,
      status: schema.quizAttempts.status,
      score: schema.quizAttempts.score,
      total: schema.quizAttempts.total,
      submittedAt: schema.quizAttempts.submittedAt,
    })
    .from(schema.quizAttempts)
    .where(and(eq(schema.quizAttempts.learnerId, userId), inArray(schema.quizAttempts.quizId, quizzes.map((q) => q.id))))
    .orderBy(desc(schema.quizAttempts.startedAt))
    .limit(20);
}
