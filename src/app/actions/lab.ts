"use server";
import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { canReadLesson } from "@/lib/permissions";
import { atomKeys } from "@/features/lab/atom-keys";
import { PARTICLE_KINDS } from "@/features/lab/atom-model";
import { awardPoints, POINTS } from "@/features/learning/server/points";
import { evaluateAchievements } from "@/features/learning/server/achievements";

const kind = z.enum(PARTICLE_KINDS as [string, ...string[]]);

/** Checks one answer. Wrong answers carry no penalty; the learner can try again at their own pace. */
export async function checkLabAnswerAction(taskId: string, answer: string) {
  const user = await getCurrentUser();
  if (!user) return { ok: false as const };
  if (!(taskId in atomKeys) || !kind.safeParse(answer).success) return { ok: false as const };
  return { ok: true as const, correct: atomKeys[taskId] === answer };
}

/**
 * Completes the lab when every task is answered correctly. Identical for 2D, 3D and VR:
 * the view is recorded for statistics only and never changes the reward.
 */
export async function completeLabAction(lessonId: string, answers: Record<string, string>, view: "2d" | "3d" | "vr") {
  const user = await getCurrentUser();
  if (!user) return { ok: false as const, error: "auth" as const };
  if (!z.uuid().safeParse(lessonId).success || !["2d", "3d", "vr"].includes(view)) return { ok: false as const, error: "invalid" as const };
  const [lesson] = await db.select({ labKey: schema.lessons.labKey }).from(schema.lessons).where(eq(schema.lessons.id, lessonId)).limit(1);
  if (!lesson || lesson.labKey !== "atom") return { ok: false as const, error: "invalid" as const };
  if (!(await canReadLesson(user, lessonId)).ok) return { ok: false as const, error: "forbidden" as const };
  const allCorrect = Object.entries(atomKeys).every(([id, key]) => answers[id] === key);
  if (!allCorrect) return { ok: false as const, error: "incomplete" as const };

  const points = await db.transaction(async (tx) => {
    await tx
      .insert(schema.lessonProgress)
      .values({ userId: user.id, lessonId, masteredAt: new Date() })
      .onConflictDoUpdate({
        target: [schema.lessonProgress.userId, schema.lessonProgress.lessonId],
        set: { masteredAt: sql`coalesce(${schema.lessonProgress.masteredAt}, now())`, updatedAt: new Date() },
      });
    return awardPoints(tx, user.id, "lab_complete", `lab:atom:${lessonId}`, POINTS.labComplete);
  });
  await db.insert(schema.auditLogs).values({ actorId: user.id, action: "lab.complete", targetType: "lesson", targetId: lessonId, details: { view } });
  const achievements = await evaluateAchievements(user.id);
  revalidatePath("/achievements");
  return { ok: true as const, points, achievements };
}
