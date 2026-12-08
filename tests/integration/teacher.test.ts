import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { inArray } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { CurrentUser } from "@/lib/auth/session";
import { canReadLesson, getOwnedClass, isClassMember } from "@/lib/permissions";
import { getOwnedCourse, getOwnedLesson } from "@/features/teacher/server";
import { getClassDetail } from "@/features/classes/server";

const ids: string[] = [];
async function mkUser(roles: CurrentUser["roles"]): Promise<CurrentUser> {
  const id = `test-${randomUUID()}`;
  ids.push(id);
  await db.insert(schema.user).values({ id, name: id.slice(0, 12), email: `${id}@test.invalid` });
  for (const role of roles) await db.insert(schema.userRoles).values({ userId: id, role });
  return { id, name: id, email: "", roles, teacherStatus: roles.includes("teacher") ? "approved" : null };
}

let teacherA: CurrentUser, teacherB: CurrentUser, learner: CurrentUser, outsider: CurrentUser;
let classId: string, courseId: string, lessonId: string, draftLessonId: string;

beforeAll(async () => {
  teacherA = await mkUser(["learner", "teacher"]);
  teacherB = await mkUser(["learner", "teacher"]);
  learner = await mkUser(["learner"]);
  outsider = await mkUser(["learner"]);
  const [c] = await db.insert(schema.courses).values({ slug: `t-${randomUUID()}`, ownerId: teacherA.id, subject: "physics", status: "published" }).returning();
  courseId = c.id;
  const [l] = await db.insert(schema.lessons).values({ courseId, position: 1, status: "published" }).returning();
  lessonId = l.id;
  const [dl] = await db.insert(schema.lessons).values({ courseId, position: 2, status: "draft" }).returning();
  draftLessonId = dl.id;
  const [cls] = await db.insert(schema.classes).values({ teacherId: teacherA.id, name: "T", joinCode: `T${randomUUID().slice(0, 8)}` }).returning();
  classId = cls.id;
  await db.insert(schema.classMemberships).values({ classId, userId: learner.id });
  await db.insert(schema.accessibilityPreferences).values({ userId: learner.id, prefs: { stepByStep: true, captions: true }, shareWithTeachers: ["captions"] });
  await db.insert(schema.assignments).values({ classId, lessonId, title: "A", createdBy: teacherA.id });
});

afterAll(async () => {
  await db.delete(schema.classes).where(inArray(schema.classes.id, [classId]));
  await db.delete(schema.courses).where(inArray(schema.courses.id, [courseId]));
  await db.delete(schema.user).where(inArray(schema.user.id, ids));
  await db.$client.end();
});

describe("teacher permissions", () => {
  it("a teacher only sees their own classes", async () => {
    expect(await getOwnedClass(teacherA, classId)).not.toBeNull();
    expect(await getOwnedClass(teacherB, classId)).toBeNull();
    expect(await getOwnedClass(learner, classId)).toBeNull();
  });
  it("a teacher only edits their own courses and lessons", async () => {
    expect(await getOwnedCourse(teacherA, courseId)).not.toBeNull();
    expect(await getOwnedCourse(teacherB, courseId)).toBeNull();
    expect(await getOwnedLesson(teacherB, lessonId)).toBeNull();
  });
  it("class membership grants access to assigned lessons only", async () => {
    expect(await isClassMember(learner.id, classId)).toBe(true);
    expect(await isClassMember(outsider.id, classId)).toBe(false);
    expect((await canReadLesson(learner, lessonId)).ok).toBe(true);
    expect((await canReadLesson(outsider, lessonId)).ok).toBe(false);
    expect((await canReadLesson(learner, draftLessonId)).ok).toBe(false);
  });
  it("the teacher sees only the needs a learner chose to share", async () => {
    const d = await getClassDetail(classId, "kk");
    const m = d.members.find((x) => x.userId === learner.id)!;
    expect(m.needs).toEqual(["captions"]);
    expect(JSON.stringify(d)).not.toContain("stepByStep");
  });
  it("an assigned published lesson of a draft course is readable by class members only", async () => {
    const { eq } = await import("drizzle-orm");
    await db.update(schema.courses).set({ status: "draft" }).where(eq(schema.courses.id, courseId));
    expect((await canReadLesson(learner, lessonId)).ok).toBe(true);
    expect((await canReadLesson(outsider, lessonId)).ok).toBe(false);
    expect((await canReadLesson(learner, draftLessonId)).ok).toBe(false);
    await db.update(schema.courses).set({ status: "published" }).where(eq(schema.courses.id, courseId));
  });
  it("membership removal takes effect immediately", async () => {
    const { and, eq } = await import("drizzle-orm");
    await db.update(schema.classMemberships).set({ status: "removed" }).where(and(eq(schema.classMemberships.classId, classId), eq(schema.classMemberships.userId, learner.id)));
    expect(await isClassMember(learner.id, classId)).toBe(false);
    expect((await canReadLesson(learner, lessonId)).ok).toBe(false);
  });
});
