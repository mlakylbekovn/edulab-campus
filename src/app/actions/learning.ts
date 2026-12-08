"use server";
import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { canReadLesson } from "@/lib/permissions";
import { awardPoints, POINTS } from "@/features/learning/server/points";
import { evaluateAchievements } from "@/features/learning/server/achievements";

const uuid = z.uuid();

export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: "auth" | "invalid" | "forbidden" | "not_found" | "server" };

/** Enroll in a published course. +20 points only on the very first enrollment, ever. */
export async function enrollAction(courseId: string): Promise<ActionResult<{ points: number }>> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "auth" };
  if (!uuid.safeParse(courseId).success) return { ok: false, error: "invalid" };
  const [course] = await db
    .select({ id: schema.courses.id, slug: schema.courses.slug, status: schema.courses.status })
    .from(schema.courses)
    .where(eq(schema.courses.id, courseId))
    .limit(1);
  if (!course || course.status !== "published") return { ok: false, error: "not_found" };

  const points = await db.transaction(async (tx) => {
    await tx
      .insert(schema.enrollments)
      .values({ userId: user.id, courseId })
      .onConflictDoUpdate({
        target: [schema.enrollments.userId, schema.enrollments.courseId],
        set: { status: "active", updatedAt: new Date() },
      });
    return awardPoints(tx, user.id, "enroll", `course:${courseId}`, POINTS.enroll);
  });
  revalidatePath(`/courses/${course.slug}`);
  revalidatePath("/catalog");
  return { ok: true, points };
}

/** Form variant for progressive enhancement: works before JavaScript has loaded (slow connections). */
export async function enrollFormAction(_: unknown, fd: FormData): Promise<ActionResult<{ points: number }>> {
  return enrollAction(String(fd.get("courseId") ?? ""));
}

/** Remember where the learner stopped. No timers, no penalties. */
export async function saveLessonPositionAction(lessonId: string, step: number, viewMode: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "auth" };
  const parsed = z.object({ lessonId: uuid, step: z.number().int().min(0).max(200), viewMode: z.enum(["text", "steps"]) }).safeParse({ lessonId, step, viewMode });
  if (!parsed.success) return { ok: false, error: "invalid" };
  const access = await canReadLesson(user, lessonId);
  if (!access.ok) return { ok: false, error: "forbidden" };
  await db
    .insert(schema.lessonProgress)
    .values({ userId: user.id, lessonId, lastStep: step, viewMode })
    .onConflictDoUpdate({
      target: [schema.lessonProgress.userId, schema.lessonProgress.lessonId],
      set: { lastStep: step, viewMode, updatedAt: new Date() },
    });
  return { ok: true };
}

/** Mark a lesson as studied. +50 points once per lesson. Does not mark mastery. */
export async function completeLessonAction(lessonId: string): Promise<ActionResult<{ points: number; achievements: string[] }>> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "auth" };
  if (!uuid.safeParse(lessonId).success) return { ok: false, error: "invalid" };
  const access = await canReadLesson(user, lessonId);
  if (!access.ok) return { ok: false, error: access.reason === "not_found" ? "not_found" : "forbidden" };

  const points = await db.transaction(async (tx) => {
    await tx
      .insert(schema.lessonProgress)
      .values({ userId: user.id, lessonId, completedAt: new Date() })
      .onConflictDoUpdate({
        target: [schema.lessonProgress.userId, schema.lessonProgress.lessonId],
        set: { completedAt: sql`coalesce(${schema.lessonProgress.completedAt}, now())`, updatedAt: new Date() },
      });
    return awardPoints(tx, user.id, "lesson_complete", `lesson:${lessonId}`, POINTS.lessonComplete);
  });
  const achievements = await evaluateAchievements(user.id);
  revalidatePath("/home");
  return { ok: true, points, achievements };
}

export async function dismissProfileCardAction(): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "auth" };
  await db
    .update(schema.learnerProfiles)
    .set({ onboardingDone: true, updatedAt: new Date() })
    .where(and(eq(schema.learnerProfiles.userId, user.id)));
  revalidatePath("/home");
  return { ok: true };
}
