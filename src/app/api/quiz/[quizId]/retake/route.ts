import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { jsonError, noStore, sameOrigin } from "@/lib/http";
import { canReadLesson } from "@/lib/permissions";
import { createAttempt, getPublicQuestions } from "@/features/quizzes/server";

export const dynamic = "force-dynamic";

/** Explicitly creates a new practice attempt on the same questions. Works without AI. Never re-grants points. */
export async function POST(req: Request, ctx: { params: Promise<{ quizId: string }> }) {
  if (!sameOrigin(req)) return jsonError(403, "origin");
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "auth");
  const { quizId } = await ctx.params;
  if (!z.uuid().safeParse(quizId).success) return jsonError(400, "invalid");
  const [quiz] = await db.select().from(schema.quizzes).where(eq(schema.quizzes.id, quizId)).limit(1);
  if (!quiz) return jsonError(404, "not_found");
  if (!(await canReadLesson(user, quiz.lessonId)).ok) return jsonError(403, "forbidden");
  const attempt = await createAttempt(quizId, user.id);
  return NextResponse.json({ quizId, attemptId: attempt.id, attemptNo: attempt.attemptNo, questions: await getPublicQuestions(quizId) }, { headers: noStore });
}
