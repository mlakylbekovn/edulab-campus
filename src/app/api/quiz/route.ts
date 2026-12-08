import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { AI_LIMITS, isAiConfigured } from "@/lib/ai/provider";
import { getLocale } from "@/lib/i18n/server";
import { canReadLesson } from "@/lib/permissions";
import { rateLimit } from "@/lib/redis";
import { jsonError, noStore, sameOrigin } from "@/lib/http";
import { getLessonFull, lessonToPlainText } from "@/features/learning/server/content";
import { createAttempt, generateValidatedQuiz, listMyAttempts, resolveRewardKey, storeQuiz } from "@/features/quizzes/server";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Previous attempts of the current user on this lesson (scores only). */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "auth");
  const lessonId = new URL(req.url).searchParams.get("lessonId");
  if (!z.uuid().safeParse(lessonId).success) return jsonError(400, "invalid");
  if (!(await canReadLesson(user, lessonId!)).ok) return jsonError(403, "forbidden");
  return NextResponse.json({ available: isAiConfigured(), attempts: await listMyAttempts(user.id, lessonId!) }, { headers: noStore });
}

const bodySchema = z.object({ lessonId: z.uuid(), assignmentId: z.uuid().nullish() });

/** Generates a validated 5×4 quiz. The response contains questions and options only — no answer key. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "origin");
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "auth");
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError(400, "invalid");
  const { lessonId } = parsed.data;

  if (!(await canReadLesson(user, lessonId)).ok) return jsonError(403, "forbidden");
  const reward = await resolveRewardKey(user, lessonId, parsed.data.assignmentId ?? null);
  if (!reward.ok) return jsonError(403, "forbidden");
  if (!isAiConfigured()) return jsonError(503, "unavailable");
  const rl = await rateLimit(`quiz:${user.id}`, Math.max(5, Math.floor(AI_LIMITS.perHour / 4)), 3600);
  if (!rl.ok) return jsonError(rl.reason === "limit" ? 429 : 503, rl.reason === "limit" ? "limit" : "unavailable");

  const locale = await getLocale();
  const l = await getLessonFull(locale, lessonId);
  if (!l?.tr) return jsonError(404, "not_found");
  const [lp] = await db.select({ level: schema.learnerProfiles.level }).from(schema.learnerProfiles).where(eq(schema.learnerProfiles.userId, user.id)).limit(1);
  const level = lp?.level ?? "standard";

  const quiz = await generateValidatedQuiz(locale, level, lessonToPlainText(l.tr).slice(0, AI_LIMITS.maxLessonChars));
  if (!quiz) return jsonError(502, "failed");

  const stored = await storeQuiz({
    lessonId,
    assignmentId: reward.assignmentId,
    locale,
    level,
    lessonVersion: l.lesson.version,
    userId: user.id,
    rewardKey: reward.rewardKey,
    quiz,
  });
  const attempt = await createAttempt(stored.quizId, user.id);
  return NextResponse.json({ quizId: stored.quizId, attemptId: attempt.id, attemptNo: attempt.attemptNo, questions: stored.questions }, { headers: noStore });
}
