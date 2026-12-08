import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db, schema } from "@/lib/db";
import type { CurrentUser } from "@/lib/auth/session";
import { awardPoints, getPointTotals } from "@/features/learning/server/points";
import { createAttempt, getAttemptResult, getPublicQuestions, storeQuiz, submitAttempt } from "@/features/quizzes/server";
import { canReadLesson } from "@/lib/permissions";
import { eq, inArray } from "drizzle-orm";

const ids: string[] = [];
async function mkUser(name: string): Promise<CurrentUser> {
  const id = `test-${randomUUID()}`;
  ids.push(id);
  await db.insert(schema.user).values({ id, name, email: `${id}@test.invalid` });
  await db.insert(schema.userRoles).values({ userId: id, role: "learner" });
  return { id, name, email: `${id}@test.invalid`, roles: ["learner"], teacherStatus: null };
}

const quiz = {
  questions: [0, 1, 2, 3, 4].map((i) => ({
    prompt: `Question number ${i}`,
    options: ["a", "b", "c", "d"],
    correctIndex: i % 4,
    explanation: "Because the lesson says so.",
  })),
};

let owner: CurrentUser, learnerA: CurrentUser, learnerB: CurrentUser, outsider: CurrentUser;
let courseId: string, lessonId: string;

beforeAll(async () => {
  owner = await mkUser("Owner");
  learnerA = await mkUser("A");
  learnerB = await mkUser("B");
  outsider = await mkUser("Outsider");
  const [c] = await db
    .insert(schema.courses)
    .values({ slug: `t-${randomUUID()}`, ownerId: owner.id, subject: "chemistry", status: "published" })
    .returning();
  courseId = c.id;
  const [l] = await db.insert(schema.lessons).values({ courseId, position: 1, status: "published" }).returning();
  lessonId = l.id;
  for (const u of [learnerA, learnerB]) await db.insert(schema.enrollments).values({ userId: u.id, courseId });
});

afterAll(async () => {
  await db.delete(schema.courses).where(eq(schema.courses.id, courseId));
  await db.delete(schema.user).where(inArray(schema.user.id, ids));
  await db.$client.end();
});

const correct = async (quizId: string) => (await getPublicQuestions(quizId)).map((q) => ({ questionId: q.id, selectedIndex: q.position - 1 === 4 ? 0 : (q.position - 1) % 4 }));

describe("points", () => {
  it("awards a (user, reason, ref) event only once", async () => {
    expect(await awardPoints(db, learnerA.id, "enroll", `course:${courseId}`, 20)).toBe(20);
    expect(await awardPoints(db, learnerA.id, "enroll", `course:${courseId}`, 20)).toBe(0);
    expect((await getPointTotals(learnerA.id)).total).toBe(20);
  });
});

describe("quizzes", () => {
  it("never exposes the answer key before submission", async () => {
    const s = await storeQuiz({ lessonId, assignmentId: null, locale: "kk", level: "standard", lessonVersion: 1, userId: learnerA.id, rewardKey: `quiz:lesson:${lessonId}`, quiz });
    const pub = await getPublicQuestions(s.quizId);
    expect(pub).toHaveLength(5);
    for (const q of pub) expect(Object.keys(q).sort()).toEqual(["id", "options", "position", "prompt"]);
    expect(JSON.stringify(s.questions)).not.toContain("correctIndex");
  });

  it("is idempotent: resubmitting returns the same result and grants nothing new", async () => {
    const s = await storeQuiz({ lessonId, assignmentId: null, locale: "kk", level: "standard", lessonVersion: 1, userId: learnerB.id, rewardKey: `quiz:lesson:${lessonId}`, quiz });
    const a = await createAttempt(s.quizId, learnerB.id);
    const answers = await correct(s.quizId);
    const r1 = await submitAttempt(learnerB, a.id, answers, "key-aaaaaaaa");
    expect(r1.ok && r1.result.score).toBe(5);
    expect(r1.ok && r1.result.pointsAwarded).toBe(50);
    const r2 = await submitAttempt(learnerB, a.id, answers, "key-bbbbbbbb");
    expect(r2.ok && r2.result.score).toBe(5);
    expect(r2.ok && r2.result.pointsAwarded).toBe(0);
    // A new practice attempt or a new generation in the same block gives no new points.
    const a2 = await createAttempt(s.quizId, learnerB.id);
    expect(a2.attemptNo).toBe(2);
    const r3 = await submitAttempt(learnerB, a2.id, answers, "key-cccccccc");
    expect(r3.ok && r3.result.pointsAwarded).toBe(0);
    expect(r3.ok && r3.result.alreadyRewarded).toBe(true);
    expect((await getPointTotals(learnerB.id)).total).toBe(50);
  });

  it("lets two learners take the same quiz independently, and nobody reads another's attempt", async () => {
    const s = await storeQuiz({ lessonId, assignmentId: null, locale: "kk", level: "standard", lessonVersion: 1, userId: owner.id, rewardKey: `quiz:shared:${lessonId}`, quiz });
    const aA = await createAttempt(s.quizId, learnerA.id);
    const aB = await createAttempt(s.quizId, learnerB.id);
    expect(aA.attemptNo).toBe(1);
    expect(aB.attemptNo).toBe(1);
    const answers = await correct(s.quizId);
    expect((await submitAttempt(learnerA, aA.id, answers, "key-dddddddd")).ok).toBe(true);
    const stolen = await submitAttempt(learnerB, aA.id, answers, "key-eeeeeeee");
    expect(stolen.ok).toBe(false);
    expect(await getAttemptResult(aA.id, learnerB.id)).toBeNull();
  });
});

describe("permissions", () => {
  it("only enrolled learners (or the owner) can read a lesson", async () => {
    expect((await canReadLesson(learnerA, lessonId)).ok).toBe(true);
    expect((await canReadLesson(owner, lessonId)).ok).toBe(true);
    expect((await canReadLesson(outsider, lessonId)).ok).toBe(false);
  });
});
