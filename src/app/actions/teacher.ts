"use server";
import { randomBytes } from "node:crypto";
import { and, asc, eq, gt, lt, desc, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { canAuthor, getCurrentUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { isLocale } from "@/lib/i18n/config";
import { audit, getOwnedCourse, getOwnedLesson } from "@/features/teacher/server";
import { checkLesson } from "@/features/teacher/checks";

type Fail = { ok: false; error: "auth" | "invalid" | "forbidden" | "not_found" | "blocked" | "server"; issues?: string[] };

async function author() {
  const user = await getCurrentUser();
  return user && canAuthor(user) ? user : null;
}

const lines = (s: FormDataEntryValue | null) =>
  String(s ?? "")
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, 30);

const courseSchema = z.object({
  title: z.string().trim().min(2).max(150),
  subject: z.enum(["chemistry", "physics", "math", "languages"]),
  level: z.enum(["standard", "advanced"]),
  description: z.string().trim().max(2000),
  goals: z.array(z.string().max(300)).max(20),
  prerequisites: z.string().trim().max(1000),
  locale: z.enum(["kk", "ru", "en"]),
});

function parseCourse(fd: FormData) {
  return courseSchema.safeParse({
    title: fd.get("title"),
    subject: fd.get("subject"),
    level: fd.get("level"),
    description: fd.get("description") ?? "",
    goals: lines(fd.get("goals")),
    prerequisites: fd.get("prerequisites") ?? "",
    locale: fd.get("locale"),
  });
}

export async function createCourseAction(_: unknown, fd: FormData): Promise<Fail | { ok: true }> {
  const user = await author();
  if (!user) return { ok: false, error: "forbidden" };
  const p = parseCourse(fd);
  if (!p.success) return { ok: false, error: "invalid" };
  const slug = `c-${randomBytes(5).toString("hex")}`;
  const [c] = await db
    .insert(schema.courses)
    .values({ slug, ownerId: user.id, subject: p.data.subject, level: p.data.level, sourceLocale: p.data.locale, status: "draft" })
    .returning({ id: schema.courses.id });
  await db.insert(schema.courseTranslations).values({
    courseId: c.id,
    locale: p.data.locale,
    title: p.data.title,
    description: p.data.description,
    goals: p.data.goals,
    prerequisites: p.data.prerequisites,
    reviewStatus: "verified",
  });
  await audit(user.id, "course.create", "course", c.id);
  redirect(`/teacher/courses/${c.id}`);
}

export async function updateCourseAction(courseId: string, _: unknown, fd: FormData): Promise<Fail | { ok: true }> {
  const user = await author();
  if (!user) return { ok: false, error: "forbidden" };
  const course = await getOwnedCourse(user, courseId);
  if (!course) return { ok: false, error: "not_found" };
  const p = parseCourse(fd);
  if (!p.success) return { ok: false, error: "invalid" };
  await db.update(schema.courses).set({ subject: p.data.subject, level: p.data.level, updatedAt: new Date() }).where(eq(schema.courses.id, courseId));
  const values = { courseId, locale: p.data.locale, title: p.data.title, description: p.data.description, goals: p.data.goals, prerequisites: p.data.prerequisites, reviewStatus: "verified" as const };
  await db
    .insert(schema.courseTranslations)
    .values(values)
    .onConflictDoUpdate({ target: [schema.courseTranslations.courseId, schema.courseTranslations.locale], set: { ...values, updatedAt: new Date() } });
  revalidatePath(`/teacher/courses/${courseId}`);
  return { ok: true };
}

export async function setCourseStatusAction(courseId: string, status: "draft" | "published"): Promise<Fail | { ok: true }> {
  const user = await author();
  if (!user) return { ok: false, error: "forbidden" };
  const course = await getOwnedCourse(user, courseId);
  if (!course) return { ok: false, error: "not_found" };
  if (status === "published") {
    const [{ n }] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.lessons)
      .where(and(eq(schema.lessons.courseId, courseId), eq(schema.lessons.status, "published")));
    if (n === 0) return { ok: false, error: "blocked" };
  }
  await db
    .update(schema.courses)
    .set({ status, publishedAt: status === "published" ? (course.publishedAt ?? new Date()) : course.publishedAt, updatedAt: new Date() })
    .where(eq(schema.courses.id, courseId));
  await audit(user.id, `course.${status}`, "course", courseId);
  revalidatePath(`/teacher/courses/${courseId}`);
  revalidatePath("/catalog");
  return { ok: true };
}

export async function addLessonAction(courseId: string, _: unknown, fd: FormData): Promise<Fail | { ok: true; lessonId: string }> {
  const user = await author();
  if (!user) return { ok: false, error: "forbidden" };
  const course = await getOwnedCourse(user, courseId);
  if (!course) return { ok: false, error: "not_found" };
  const title = z.string().trim().min(2).max(200).safeParse(fd.get("title"));
  if (!title.success) return { ok: false, error: "invalid" };
  const [{ max }] = await db
    .select({ max: sql<number>`coalesce(max(${schema.lessons.position}), 0)::int` })
    .from(schema.lessons)
    .where(eq(schema.lessons.courseId, courseId));
  const [l] = await db.insert(schema.lessons).values({ courseId, position: max + 1, status: "draft" }).returning({ id: schema.lessons.id });
  await db.insert(schema.lessonTranslations).values({ lessonId: l.id, locale: course.sourceLocale, title: title.data, reviewStatus: "verified" });
  revalidatePath(`/teacher/courses/${courseId}`);
  return { ok: true, lessonId: l.id };
}

/** Keyboard alternative to drag-and-drop: swap with the neighbour. */
export async function moveLessonAction(lessonId: string, dir: "up" | "down"): Promise<Fail | { ok: true; position: number }> {
  const user = await author();
  if (!user) return { ok: false, error: "forbidden" };
  if (!z.uuid().safeParse(lessonId).success) return { ok: false, error: "invalid" };
  const r = await getOwnedLesson(user, lessonId);
  if (!r) return { ok: false, error: "not_found" };
  const pos = r.lesson.position;
  const [neighbour] = await db
    .select()
    .from(schema.lessons)
    .where(and(eq(schema.lessons.courseId, r.course.id), dir === "up" ? lt(schema.lessons.position, pos) : gt(schema.lessons.position, pos)))
    .orderBy(dir === "up" ? desc(schema.lessons.position) : asc(schema.lessons.position))
    .limit(1);
  if (!neighbour) return { ok: true, position: pos };
  await db.transaction(async (tx) => {
    await tx.update(schema.lessons).set({ position: neighbour.position }).where(eq(schema.lessons.id, lessonId));
    await tx.update(schema.lessons).set({ position: pos }).where(eq(schema.lessons.id, neighbour.id));
  });
  revalidatePath(`/teacher/courses/${r.course.id}`);
  return { ok: true, position: neighbour.position };
}

const draftSchema = z.object({
  title: z.string().trim().max(200),
  objective: z.string().trim().max(1000),
  plan: z.array(z.string().trim().max(300)).max(20),
  sections: z.array(z.object({ heading: z.string().trim().max(200), text: z.string().trim().max(8000) })).max(30),
  steps: z.array(z.string().trim().max(1000)).max(40),
  example: z.string().trim().max(4000),
  figures: z.array(z.object({ title: z.string().trim().max(200), description: z.string().trim().max(3000) })).max(20),
  glossary: z.array(z.object({ term: z.string().trim().max(100), definition: z.string().trim().max(500) })).max(40),
  estMinutes: z.number().int().min(1).max(240),
});

/** Saves a lesson translation. Teacher-saved text is marked as verified for that language. */
export async function saveLessonAction(lessonId: string, locale: string, input: unknown): Promise<Fail | { ok: true; version: number; savedAt: string }> {
  const user = await author();
  if (!user) return { ok: false, error: "forbidden" };
  if (!z.uuid().safeParse(lessonId).success || !isLocale(locale)) return { ok: false, error: "invalid" };
  const r = await getOwnedLesson(user, lessonId);
  if (!r) return { ok: false, error: "not_found" };
  const p = draftSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "invalid" };
  const { estMinutes, ...content } = p.data;
  const clean = {
    ...content,
    plan: content.plan.filter(Boolean),
    steps: content.steps.filter(Boolean),
    sections: content.sections.filter((s) => s.heading || s.text),
    figures: content.figures.filter((f) => f.title || f.description),
    glossary: content.glossary.filter((g) => g.term),
  };
  const values = { lessonId, locale, ...clean, title: clean.title || "—", reviewStatus: "verified" as const };
  await db
    .insert(schema.lessonTranslations)
    .values(values)
    .onConflictDoUpdate({ target: [schema.lessonTranslations.lessonId, schema.lessonTranslations.locale], set: { ...values, updatedAt: new Date() } });
  const [l] = await db
    .update(schema.lessons)
    .set({ estMinutes, version: sql`${schema.lessons.version} + 1`, updatedAt: new Date() })
    .where(eq(schema.lessons.id, lessonId))
    .returning({ version: schema.lessons.version });
  return { ok: true, version: l.version, savedAt: new Date().toISOString() };
}

export async function setLessonStatusAction(lessonId: string, status: "draft" | "published"): Promise<Fail | { ok: true }> {
  const user = await author();
  if (!user) return { ok: false, error: "forbidden" };
  if (!z.uuid().safeParse(lessonId).success) return { ok: false, error: "invalid" };
  const r = await getOwnedLesson(user, lessonId);
  if (!r) return { ok: false, error: "not_found" };
  if (status === "published") {
    const [tr] = await db
      .select()
      .from(schema.lessonTranslations)
      .where(and(eq(schema.lessonTranslations.lessonId, lessonId), eq(schema.lessonTranslations.locale, r.course.sourceLocale)))
      .limit(1);
    const blockers = tr ? checkLesson(tr).filter((i) => i.level === "blocker") : [{ key: "title" as const, level: "blocker" as const }];
    if (blockers.length) return { ok: false, error: "blocked", issues: blockers.map((b) => b.key) };
  }
  await db.update(schema.lessons).set({ status, updatedAt: new Date() }).where(eq(schema.lessons.id, lessonId));
  await audit(user.id, `lesson.${status}`, "lesson", lessonId);
  revalidatePath(`/teacher/courses/${r.course.id}`);
  revalidatePath(`/teacher/lessons/${lessonId}`);
  return { ok: true };
}

const workSchema = z.object({
  maxSessionsPerDay: z.coerce.number().int().min(0).max(12),
  breakMinutes: z.coerce.number().int().min(0).max(240),
  formats: z.array(z.enum(["text", "voice", "async"])),
  subjects: z.array(z.enum(["chemistry", "physics", "math", "languages"])),
  experience: z.string().trim().max(2000),
});

export async function saveWorkSettingsAction(_: unknown, fd: FormData): Promise<Fail | { ok: true }> {
  const user = await author();
  if (!user) return { ok: false, error: "forbidden" };
  const p = workSchema.safeParse({
    maxSessionsPerDay: fd.get("maxSessionsPerDay"),
    breakMinutes: fd.get("breakMinutes"),
    formats: fd.getAll("formats"),
    subjects: fd.getAll("subjects"),
    experience: fd.get("experience") ?? "",
  });
  if (!p.success) return { ok: false, error: "invalid" };
  await db
    .insert(schema.teacherProfiles)
    .values({ userId: user.id, ...p.data })
    .onConflictDoUpdate({ target: schema.teacherProfiles.userId, set: { ...p.data, updatedAt: new Date() } });
  revalidatePath("/teacher");
  return { ok: true };
}
