import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { AssignForm } from "@/features/classes/AssignForm";
import { FeedbackForm } from "@/features/classes/FeedbackForm";
import { getAssignableLessons, getClassDetail } from "@/features/classes/server";
import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { formatDateTime } from "@/lib/i18n/format";
import { getT } from "@/lib/i18n/server";
import type { TKey } from "@/lib/i18n/translate";
import { getOwnedClass } from "@/lib/permissions";

export default async function TeacherClass({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { t, locale } = await getT();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const cls = await getOwnedClass(user, id);
  if (!cls) notFound();
  const [detail, groups, [lp]] = await Promise.all([
    getClassDetail(id, locale),
    getAssignableLessons(user.id, locale),
    db.select({ tz: schema.learnerProfiles.timeZone }).from(schema.learnerProfiles).where(eq(schema.learnerProfiles.userId, user.id)).limit(1),
  ]);
  const tz = lp?.tz ?? "Asia/Almaty";
  const statusLabel = (s?: { status: string }) => t(s ? (`cl.status.${s.status}` as TKey) : "cl.status.none");

  return (
    <div className="space-y-6">
      <nav aria-label="breadcrumb" className="text-sm">
        <Link href="/teacher/classes" className="link">
          {t("cl.title")}
        </Link>
      </nav>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">{cls.name}</h1>
          <p className="text-lg">{t("cl.code", { code: cls.joinCode })}</p>
        </div>
        <Link href={`/classes/${cls.id}`} className="btn btn-secondary">
          {t("cl.openRoom")}
        </Link>
      </header>

      <section aria-labelledby="members-h" className="card p-4">
        <h2 id="members-h" className="text-lg font-bold">
          {t("cl.members")} ({detail.members.length})
        </h2>
        {detail.members.length === 0 ? (
          <p className="text-muted">{t("cl.noMembers")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="mt-2 w-full text-left">
              <caption className="sr-only">{t("cl.members")}</caption>
              <thead>
                <tr className="border-b border-border">
                  <th scope="col" className="py-2 pr-3">
                    {t("cl.learner")}
                  </th>
                  <th scope="col" className="py-2">
                    {t("cl.needs")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {detail.members.map((m) => (
                  <tr key={m.userId} className="border-b border-border/50">
                    <th scope="row" className="py-2 pr-3 font-semibold">
                      {m.name}
                    </th>
                    <td className="py-2">{m.needs.length ? m.needs.map((n) => t(`need.${n}` as TKey)).join(", ") : t("cl.noNeeds")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-2 text-sm text-muted">{t("cl.needsNote")}</p>
      </section>

      {detail.assignments.length > 0 && detail.members.length > 0 && (
        <section aria-labelledby="progress-h" className="card p-4">
          <h2 id="progress-h" className="text-lg font-bold">
            {t("cl.progress")}
          </h2>
          <div className="overflow-x-auto">
            <table className="mt-2 w-full text-left text-sm">
              <caption className="sr-only">{t("cl.progress")}</caption>
              <thead>
                <tr className="border-b border-border">
                  <th scope="col" className="py-2 pr-3">
                    {t("cl.learner")}
                  </th>
                  {detail.assignments.map((a) => (
                    <th key={a.id} scope="col" className="py-2 pr-3">
                      {a.title}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {detail.members.map((m) => (
                  <tr key={m.userId} className="border-b border-border/50">
                    <th scope="row" className="py-2 pr-3">
                      {m.name}
                    </th>
                    {detail.assignments.map((a) => {
                      const s = a.submissions.find((x) => x.learnerId === m.userId);
                      return (
                        <td key={a.id} className="py-2 pr-3">
                          {statusLabel(s)}
                          {s?.score != null && ` · ${t("cl.quizScore", { score: s.score, total: s.total ?? 0 })}`}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section aria-labelledby="assignments-h" className="space-y-3">
        <h2 id="assignments-h" className="text-xl font-bold">
          {t("cl.assignments")}
        </h2>
        {detail.assignments.length === 0 && <p className="text-muted">{t("cl.noAssignments")}</p>}
        {detail.assignments.map((a) => (
          <article key={a.id} aria-labelledby={`a-${a.id}`} className="card space-y-3 p-4">
            <header>
              <h3 id={`a-${a.id}`} className="text-lg font-bold">
                {a.title}
              </h3>
              <p className="text-sm text-muted">
                {a.lessonTitle} · {t(`cl.format.${a.format}` as TKey)}
                {a.dueAt ? ` · ${formatDateTime(locale, a.dueAt, tz)}` : ""}
              </p>
            </header>
            {a.submissions.length === 0 ? (
              <p className="text-muted">{t("teacher.nothingToReview")}</p>
            ) : (
              <ul className="space-y-3">
                {a.submissions.map((s) => {
                  const name = detail.members.find((m) => m.userId === s.learnerId)?.name ?? "—";
                  return (
                    <li key={s.id} className="rounded-xl border border-border p-3">
                      <h4 className="font-bold">
                        {name} — {statusLabel(s)}
                        {s.score != null && ` · ${t("cl.quizScore", { score: s.score, total: s.total ?? 0 })}`}
                      </h4>
                      <p className="mt-1 text-sm font-semibold">{t("rv.answer")}</p>
                      <p className="whitespace-pre-wrap">{s.text || t("rv.noText")}</p>
                      {s.feedback.length > 0 && (
                        <div className="mt-2">
                          <p className="text-sm font-semibold">{t("rv.previous")}</p>
                          <ul className="list-disc pl-5">
                            {s.feedback.map((f) => (
                              <li key={f.id} className="whitespace-pre-wrap">
                                {f.text}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      <div className="mt-2">
                        <FeedbackForm submissionId={s.id} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </article>
        ))}
      </section>

      <section aria-labelledby="assign-h" className="card p-4">
        <h2 id="assign-h" className="mb-3 text-lg font-bold">
          {t("cl.assign")}
        </h2>
        <AssignForm classId={cls.id} groups={groups} />
      </section>
    </div>
  );
}
