import type { Metadata } from "next";
import Link from "next/link";
import { Bot, Building2, CloudDownload, ArrowRight } from "lucide-react";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { NotificationsList } from "@/features/teacher/NotificationsList";
import { ProfileCard } from "@/features/learning/components/ProfileCard";
import { getContinueCourses, getLearnerProfile, getOpenAssignments } from "@/features/learning/server/home";
import { getLearningStats, getPointTotals } from "@/features/learning/server/points";
import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { and, desc, eq, isNull } from "drizzle-orm";
import { formatDateTime, formatNumber, hourInZone } from "@/lib/i18n/format";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("nav.home") };
}

export default async function HomePage() {
  const user = await requireUser();
  const { t, locale } = await getT();
  const [profile, stats, points, cont, assignments, notes] = await Promise.all([
    getLearnerProfile(user.id),
    getLearningStats(user.id),
    getPointTotals(user.id),
    getContinueCourses(user.id, locale),
    getOpenAssignments(user.id, locale),
    db
      .select()
      .from(schema.notifications)
      .where(and(eq(schema.notifications.userId, user.id), isNull(schema.notifications.readAt)))
      .orderBy(desc(schema.notifications.createdAt))
      .limit(10),
  ]);
  const tz = profile?.timeZone ?? "Asia/Almaty";
  const h = hourInZone(new Date(), tz);
  const greetKey = h < 12 && h >= 5 ? "home.greeting.morning" : h < 18 && h >= 5 ? "home.greeting.day" : "home.greeting.evening";
  const totalLessons = cont.reduce((s, c) => s + c.total, 0);
  const doneLessons = cont.reduce((s, c) => s + c.done, 0);
  const firstName = user.name.split(" ")[0];

  const statItems = [
    { label: t("home.stats.courses"), value: stats.courses },
    { label: t("home.stats.lessons"), value: stats.completed },
    { label: t("home.stats.quizzes"), value: stats.quizzes },
    { label: t("home.stats.achievements"), value: stats.achievements },
    { label: t("home.stats.points"), value: points.total },
  ];

  return (
    <div className="space-y-6">
      <section aria-labelledby="greeting">
        <h1 id="greeting" className="text-2xl font-extrabold sm:text-3xl">
          {t(greetKey, { name: firstName })}
        </h1>
        {totalLessons > 0 && (
          <div className="mt-3 max-w-xl">
            <ProgressBar value={doneLessons} max={totalLessons} label={t("home.overall")} text={`${doneLessons} / ${totalLessons}`} />
          </div>
        )}
      </section>

      <section aria-labelledby="stats">
        <h2 id="stats" className="sr-only">
          {t("home.stats")}
        </h2>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {statItems.map((s) => (
            <div key={s.label} className="card p-3">
              <dt className="text-sm text-muted">{s.label}</dt>
              <dd className="text-2xl font-extrabold">{formatNumber(locale, s.value)}</dd>
            </div>
          ))}
        </dl>
      </section>

      {!profile?.onboardingDone && <ProfileCard />}

      {notes.length > 0 && <NotificationsList items={notes.map((n) => ({ id: n.id, kind: n.kind, payload: n.payload, readAt: null }))} />}

      {assignments.length > 0 && (
        <section aria-labelledby="assignments" className="card p-4">
          <h2 id="assignments" className="text-lg font-bold">
            {t("home.assignments")}
          </h2>
          <ul className="mt-2 divide-y divide-border">
            {assignments.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div>
                  <p className="font-semibold">{a.title}</p>
                  <p className="text-sm text-muted">
                    {a.className}
                    {a.dueAt ? ` · ${formatDateTime(locale, a.dueAt, tz)}` : ""}
                  </p>
                </div>
                <Link href={`/lessons/${a.lessonId}?assignment=${a.id}`} className="btn btn-sm btn-secondary">
                  {t("common.open")}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="continue">
        <h2 id="continue" className="mb-3 text-xl font-bold">
          {t("home.continue")}
        </h2>
        {cont.length === 0 ? (
          <div className="card p-4">
            <p>{t("home.noCourses")}</p>
            <Link href="/catalog" className="btn btn-primary mt-3">
              {t("home.exploreCatalog")}
            </Link>
          </div>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {cont.map((c) => (
              <li key={c.slug} className="card p-4">
                <p className="text-sm text-muted">{t(`subject.${c.subject}`)}</p>
                <h3 className="text-lg font-bold">
                  <Link href={`/courses/${c.slug}`} className="hover:underline">
                    {c.title}
                  </Link>
                </h3>
                <div className="mt-2">
                  <ProgressBar value={c.done} max={c.total} label={t("course.progress", { done: c.done, total: c.total })} text={`${c.total ? Math.round((c.done / c.total) * 100) : 0}%`} />
                </div>
                {c.nextLesson ? (
                  <Link href={`/lessons/${c.nextLesson.id}`} className="btn btn-primary btn-sm mt-3">
                    {t("home.nextLesson", { title: c.nextLesson.title })}
                    <ArrowRight aria-hidden="true" size={16} />
                  </Link>
                ) : (
                  <p className="mt-3 font-semibold text-success">{t("home.courseDone")}</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="quick">
        <h2 id="quick" className="mb-3 text-xl font-bold">
          {t("home.quick")}
        </h2>
        <ul className="grid gap-3 sm:grid-cols-3">
          <li>
            <Link href="/tutor" className="card flex min-h-16 items-center gap-3 p-4 hover:border-accent">
              <Bot aria-hidden="true" className="text-accent" />
              {t("home.quick.tutor")}
            </Link>
          </li>
          <li>
            <Link href="/campus" className="card flex min-h-16 items-center gap-3 p-4 hover:border-accent">
              <Building2 aria-hidden="true" className="text-accent" />
              {t("home.quick.campus")}
            </Link>
          </li>
          <li>
            <Link href="/offline-library" className="card flex min-h-16 items-center gap-3 p-4 hover:border-accent">
              <CloudDownload aria-hidden="true" className="text-accent" />
              {t("home.quick.offline")}
            </Link>
          </li>
        </ul>
      </section>
    </div>
  );
}
