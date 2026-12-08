import type { Metadata } from "next";
import Link from "next/link";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { NotificationsList } from "@/features/teacher/NotificationsList";
import { getTeacherProfile } from "@/features/teacher/server";
import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("teacher.title") };
}

export default async function TeacherHome() {
  const user = await requireUser();
  const { t } = await getT();
  const profile = await getTeacherProfile(user.id);
  const approved = user.roles.includes("teacher") || user.roles.includes("admin");

  const myClasses = await db.select({ id: schema.classes.id }).from(schema.classes).where(eq(schema.classes.teacherId, user.id));
  const classIds = myClasses.map((c) => c.id);
  const [[toReview], [drafts], notes] = await Promise.all([
    classIds.length
      ? db
          .select({ n: sql<number>`count(*)::int` })
          .from(schema.submissions)
          .innerJoin(schema.assignments, eq(schema.assignments.id, schema.submissions.assignmentId))
          .where(and(inArray(schema.assignments.classId, classIds), eq(schema.submissions.status, "submitted")))
      : [{ n: 0 }],
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.lessons)
      .innerJoin(schema.courses, eq(schema.courses.id, schema.lessons.courseId))
      .where(and(eq(schema.courses.ownerId, user.id), eq(schema.lessons.status, "draft"))),
    db
      .select()
      .from(schema.notifications)
      .where(and(eq(schema.notifications.userId, user.id), isNull(schema.notifications.readAt)))
      .orderBy(desc(schema.notifications.createdAt))
      .limit(20),
  ]);

  const stats = [
    { label: t("teacher.toReview"), value: toReview.n, href: "/teacher/classes" },
    { label: t("teacher.drafts"), value: drafts.n, href: "/teacher/courses" },
    { label: t("teacher.classesCount"), value: classIds.length, href: "/teacher/classes" },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold">{t("teacher.title")}</h1>
      {profile?.status === "pending" && !approved && <p className="rounded-xl border-2 border-warning p-3">{t("teacher.pending")}</p>}
      {profile?.status === "rejected" && <p className="rounded-xl border-2 border-danger p-3">{t("teacher.rejected", { note: profile.reviewNote ?? "—" })}</p>}

      <ul className="grid gap-3 sm:grid-cols-3">
        {stats.map((s) => (
          <li key={s.label}>
            <Link href={s.href} className="card block p-4 hover:border-accent">
              <span className="block text-sm text-muted">{s.label}</span>
              <span className="text-3xl font-extrabold">{s.value}</span>
            </Link>
          </li>
        ))}
      </ul>

      <section aria-labelledby="next" className="card p-4">
        <h2 id="next" className="text-lg font-bold">
          {t("teacher.quick")}
        </h2>
        <div className="mt-2 flex flex-wrap gap-2">
          <Link href="/teacher/courses#new-course" className="btn btn-primary">
            {t("teacher.newCourse")}
          </Link>
          {approved && (
            <Link href="/teacher/classes#new-class" className="btn btn-secondary">
              {t("teacher.newClass")}
            </Link>
          )}
          {toReview.n > 0 && (
            <Link href="/teacher/classes" className="btn btn-secondary">
              {t("teacher.reviewQueue")} ({toReview.n})
            </Link>
          )}
        </div>
        {profile && (
          <p className="mt-3 text-sm text-muted">
            {t("teacher.load")}: {t("teacher.loadText", { n: profile.maxSessionsPerDay, m: profile.breakMinutes })} ·{" "}
            <Link href="/teacher/schedule" className="link">
              {t("tc.edit")}
            </Link>
          </p>
        )}
      </section>

      <NotificationsList items={notes.map((n) => ({ id: n.id, kind: n.kind, payload: n.payload, readAt: n.readAt?.toISOString() ?? null }))} />
    </div>
  );
}
