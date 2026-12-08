"use server";
import { randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { getOwnedClass, isClassMember } from "@/lib/permissions";
import { audit, isApprovedTeacher, notify } from "@/features/teacher/server";

type R = { ok: true } | { ok: false; error: "auth" | "invalid" | "forbidden" | "not_found" };

function joinCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(6);
  return [...bytes].map((b) => alphabet[b % alphabet.length]).join("");
}

export async function createClassAction(_: unknown, fd: FormData): Promise<R> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "auth" };
  if (!(await isApprovedTeacher(user))) return { ok: false, error: "forbidden" };
  const name = z.string().trim().min(1).max(100).safeParse(fd.get("name"));
  if (!name.success) return { ok: false, error: "invalid" };
  const [c] = await db.insert(schema.classes).values({ teacherId: user.id, name: name.data, joinCode: joinCode() }).returning({ id: schema.classes.id });
  await audit(user.id, "class.create", "class", c.id);
  revalidatePath("/teacher/classes");
  return { ok: true };
}

const assignSchema = z.object({
  lessonId: z.uuid(),
  title: z.string().trim().min(1).max(200),
  instructions: z.string().trim().max(3000),
  format: z.enum(["quiz", "text", "any"]),
  dueAt: z
    .string()
    .optional()
    .transform((v) => (v ? new Date(v) : null))
    .refine((d) => d === null || !Number.isNaN(d.getTime())),
});

/** The lesson must be published; either in a published course or in the teacher's own course. */
async function lessonAssignable(userId: string, lessonId: string) {
  const [r] = await db
    .select({ ls: schema.lessons.status, cs: schema.courses.status, owner: schema.courses.ownerId })
    .from(schema.lessons)
    .innerJoin(schema.courses, eq(schema.courses.id, schema.lessons.courseId))
    .where(eq(schema.lessons.id, lessonId))
    .limit(1);
  return !!r && r.ls === "published" && (r.owner === userId || r.cs === "published");
}

export async function createAssignmentAction(classId: string, _: unknown, fd: FormData): Promise<R> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "auth" };
  const cls = await getOwnedClass(user, classId);
  if (!cls || !(await isApprovedTeacher(user))) return { ok: false, error: "forbidden" };
  const p = assignSchema.safeParse({
    lessonId: fd.get("lessonId"),
    title: fd.get("title"),
    instructions: fd.get("instructions") ?? "",
    format: fd.get("format"),
    dueAt: fd.get("dueAt") || undefined,
  });
  if (!p.success) return { ok: false, error: "invalid" };
  if (!(await lessonAssignable(user.id, p.data.lessonId))) return { ok: false, error: "forbidden" };
  const [a] = await db
    .insert(schema.assignments)
    .values({ classId, lessonId: p.data.lessonId, title: p.data.title, instructions: p.data.instructions, format: p.data.format, dueAt: p.data.dueAt, createdBy: user.id })
    .returning({ id: schema.assignments.id });
  const members = await db
    .select({ userId: schema.classMemberships.userId })
    .from(schema.classMemberships)
    .where(and(eq(schema.classMemberships.classId, classId), eq(schema.classMemberships.status, "active")));
  for (const m of members) await notify(m.userId, "assignment", { title: p.data.title, assignmentId: a.id, lessonId: p.data.lessonId });
  revalidatePath(`/teacher/classes/${classId}`);
  return { ok: true };
}

/** Written answer for an assignment. One submission per learner, updatable until reviewed. */
export async function submitTextAnswerAction(assignmentId: string, _: unknown, fd: FormData): Promise<R> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "auth" };
  const text = z.string().trim().min(1).max(10000).safeParse(fd.get("text"));
  if (!z.uuid().safeParse(assignmentId).success || !text.success) return { ok: false, error: "invalid" };
  const [a] = await db
    .select({ a: schema.assignments, teacherId: schema.classes.teacherId })
    .from(schema.assignments)
    .innerJoin(schema.classes, eq(schema.classes.id, schema.assignments.classId))
    .where(eq(schema.assignments.id, assignmentId))
    .limit(1);
  if (!a || !(await isClassMember(user.id, a.a.classId))) return { ok: false, error: "forbidden" };
  if (a.a.format === "quiz") return { ok: false, error: "invalid" };
  await db
    .insert(schema.submissions)
    .values({ assignmentId, learnerId: user.id, text: text.data })
    .onConflictDoUpdate({ target: [schema.submissions.assignmentId, schema.submissions.learnerId], set: { text: text.data, submittedAt: new Date(), status: "submitted" } });
  await notify(a.teacherId, "submission", { learner: user.name, title: a.a.title, classId: a.a.classId });
  revalidatePath(`/lessons/${a.a.lessonId}`);
  return { ok: true };
}

export async function sendFeedbackAction(submissionId: string, _: unknown, fd: FormData): Promise<R> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "auth" };
  const text = z.string().trim().min(1).max(5000).safeParse(fd.get("text"));
  if (!z.uuid().safeParse(submissionId).success || !text.success) return { ok: false, error: "invalid" };
  const [s] = await db
    .select({ s: schema.submissions, a: schema.assignments, teacherId: schema.classes.teacherId })
    .from(schema.submissions)
    .innerJoin(schema.assignments, eq(schema.assignments.id, schema.submissions.assignmentId))
    .innerJoin(schema.classes, eq(schema.classes.id, schema.assignments.classId))
    .where(eq(schema.submissions.id, submissionId))
    .limit(1);
  if (!s || (s.teacherId !== user.id && !user.roles.includes("admin"))) return { ok: false, error: "forbidden" };
  await db.insert(schema.teacherFeedback).values({ submissionId, teacherId: user.id, text: text.data });
  await db.update(schema.submissions).set({ status: "reviewed" }).where(eq(schema.submissions.id, submissionId));
  await notify(s.s.learnerId, "feedback", { title: s.a.title, lessonId: s.a.lessonId, assignmentId: s.a.id });
  revalidatePath(`/teacher/classes/${s.a.classId}`);
  return { ok: true };
}

export async function setSessionStatusAction(classId: string, status: "idle" | "live" | "ended"): Promise<R> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "auth" };
  if (!z.uuid().safeParse(classId).success) return { ok: false, error: "invalid" };
  const cls = await getOwnedClass(user, classId);
  if (!cls) return { ok: false, error: "forbidden" };
  await db.update(schema.classes).set({ sessionStatus: status, updatedAt: new Date() }).where(eq(schema.classes.id, classId));
  revalidatePath(`/classes/${classId}`);
  return { ok: true };
}

export async function markNotificationsReadAction(): Promise<R> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "auth" };
  await db.update(schema.notifications).set({ readAt: new Date() }).where(eq(schema.notifications.userId, user.id));
  revalidatePath("/teacher");
  revalidatePath("/home");
  return { ok: true };
}
