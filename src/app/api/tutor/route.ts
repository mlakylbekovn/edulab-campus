import { streamText, type ModelMessage } from "ai";
import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { AI_LIMITS, getModel, isAiConfigured } from "@/lib/ai/provider";
import { buildTutorSystem } from "@/lib/ai/rules";
import { getLocale } from "@/lib/i18n/server";
import { canReadLesson } from "@/lib/permissions";
import { rateLimit } from "@/lib/redis";
import { jsonError, noStore, sameOrigin } from "@/lib/http";
import { getLessonFull, lessonToPlainText } from "@/features/learning/server/content";
import { getDeliveryPrefs } from "@/features/learning/server/prefs";
import { evaluateAchievements } from "@/features/learning/server/achievements";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const bodySchema = z.object({
  lessonId: z.uuid().nullish(),
  message: z.string().trim().min(1).max(AI_LIMITS.maxMessageChars),
  clientId: z.string().min(8).max(100),
});

async function findThread(userId: string, lessonId: string | null) {
  const [t] = await db
    .select()
    .from(schema.tutorThreads)
    .where(and(eq(schema.tutorThreads.userId, userId), lessonId ? eq(schema.tutorThreads.lessonId, lessonId) : isNull(schema.tutorThreads.lessonId)))
    .orderBy(desc(schema.tutorThreads.updatedAt))
    .limit(1);
  return t ?? null;
}

/** History of the current user's own thread for a lesson. */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "auth");
  const lessonId = new URL(req.url).searchParams.get("lessonId");
  if (lessonId && !z.uuid().safeParse(lessonId).success) return jsonError(400, "invalid");
  if (lessonId && !(await canReadLesson(user, lessonId)).ok) return jsonError(403, "forbidden");
  const thread = await findThread(user.id, lessonId);
  const messages = thread
    ? await db
        .select({ id: schema.tutorMessages.id, role: schema.tutorMessages.role, content: schema.tutorMessages.content, clientId: schema.tutorMessages.clientId })
        .from(schema.tutorMessages)
        .where(eq(schema.tutorMessages.threadId, thread.id))
        .orderBy(asc(schema.tutorMessages.createdAt))
        .limit(100)
    : [];
  return NextResponse.json({ available: isAiConfigured(), messages }, { headers: noStore });
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "origin");
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "auth");
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError(400, "invalid");
  const { message, clientId } = parsed.data;
  const lessonId = parsed.data.lessonId ?? null;

  const locale = await getLocale();
  let lessonText: string | null = null;
  if (lessonId) {
    const access = await canReadLesson(user, lessonId);
    if (!access.ok) return jsonError(403, "forbidden");
    const l = await getLessonFull(locale, lessonId);
    if (l?.tr) lessonText = lessonToPlainText(l.tr).slice(0, AI_LIMITS.maxLessonChars);
  }

  const model = getModel();
  if (!model) return jsonError(503, "unavailable");
  const rl = await rateLimit(`tutor:${user.id}`, AI_LIMITS.perHour, 3600);
  if (!rl.ok) return jsonError(rl.reason === "limit" ? 429 : 503, rl.reason === "limit" ? "limit" : "unavailable");

  // Thread + idempotent storage of the user's message (a retried send is not stored twice).
  let thread = await findThread(user.id, lessonId);
  if (!thread) [thread] = await db.insert(schema.tutorThreads).values({ userId: user.id, lessonId }).returning();
  await db.insert(schema.tutorMessages).values({ threadId: thread.id, role: "user", content: message, clientId }).onConflictDoNothing();
  await db.update(schema.tutorThreads).set({ updatedAt: new Date() }).where(eq(schema.tutorThreads.id, thread.id));

  const history = await db
    .select({ role: schema.tutorMessages.role, content: schema.tutorMessages.content })
    .from(schema.tutorMessages)
    .where(eq(schema.tutorMessages.threadId, thread.id))
    .orderBy(desc(schema.tutorMessages.createdAt))
    .limit(AI_LIMITS.maxHistoryMessages);
  const messages: ModelMessage[] = history.reverse().map((m) => ({ role: m.role, content: m.content }));

  const prefs = await getDeliveryPrefs(user.id);
  const threadId = thread.id;
  const result = streamText({
    model,
    system: buildTutorSystem(locale, prefs, lessonText),
    messages,
    abortSignal: req.signal,
    timeout: AI_LIMITS.tutorTimeoutMs,
    maxOutputTokens: 800,
    temperature: 0.4,
    onFinish: async ({ text }) => {
      if (text.trim()) {
        await db.insert(schema.tutorMessages).values({ threadId, role: "assistant", content: text, clientId: `a:${clientId}` }).onConflictDoNothing();
        await evaluateAchievements(user.id).catch(() => {});
      }
    },
    onError: () => {
      /* never log prompts or children's messages */
    },
  });
  return result.toTextStreamResponse({ headers: { ...noStore, "X-Accel-Buffering": "no" } });
}
