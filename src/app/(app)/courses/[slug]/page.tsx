import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Circle, Star } from "lucide-react";
import { SubjectCover } from "@/components/ui/SubjectCover";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { EnrollButton } from "@/features/learning/components/EnrollButton";
import { OfflineSaveButton } from "@/features/offline/OfflineSaveButton";
import { getCourseBySlug } from "@/features/learning/server/content";
import { requireUser } from "@/lib/auth/session";
import { formatDuration } from "@/lib/i18n/format";
import { levelKey, subjectKey } from "@/lib/i18n/keys";
import { getT } from "@/lib/i18n/server";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const user = await requireUser();
  const { locale } = await getT();
  const data = await getCourseBySlug(locale, (await params).slug, user.id);
  return { title: data?.tr?.title ?? "EduLab" };
}

export default async function CoursePage({ params }: Props) {
  const user = await requireUser();
  const { t, locale } = await getT();
  const { slug } = await params;
  const data = await getCourseBySlug(locale, slug, user.id);
  if (!data || !data.tr) notFound();
  const { course, tr, lessons, enrolled, learners, ownerName } = data;
  const isOwner = course.ownerId === user.id || user.roles.includes("admin");
  if (course.status !== "published" && !isOwner) notFound();

  const visible = lessons.filter((l) => l.status === "published" || isOwner);
  const done = visible.filter((l) => l.progress?.completedAt).length;
  const minutes = visible.reduce((s, l) => s + l.estMinutes, 0);
  const next = visible.find((l) => !l.progress?.completedAt) ?? visible[0];
  const canOpen = enrolled || isOwner;
  const langAttr = tr.isFallback ? tr.locale : undefined;

  return (
    <article className="space-y-6">
      <nav aria-label="breadcrumb" className="text-sm">
        <Link href="/catalog" className="link">
          {t("catalog.title")}
        </Link>
      </nav>
      <header className="card grid overflow-hidden md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <SubjectCover subject={course.subject} className="h-40 md:order-2 md:h-full" />
        <div className="p-5 sm:p-7">
        <p className="mt-2 text-sm text-muted">
          {t(subjectKey(course.subject))} · {t(levelKey(course.level))}
          {course.gradeFrom && course.gradeTo ? ` · ${t("grade.range", { from: course.gradeFrom, to: course.gradeTo })}` : ""}
        </p>
        <h1 className="mt-1 text-3xl font-extrabold leading-tight sm:text-4xl" lang={langAttr}>
          {tr.title}
        </h1>
        {tr.isFallback && <p className="text-sm text-warning">{t("common.languageOriginal", { lang: tr.locale.toUpperCase() })}</p>}
        <p className="prose-read mt-2 text-muted" lang={langAttr}>
          {tr.description}
        </p>
        <p className="mt-2 text-sm">
          {t("catalog.teacher", { name: ownerName })} · {t("catalog.lessons", { n: visible.length })} · {t("course.duration", { time: formatDuration(locale, minutes) })} ·{" "}
          {learners > 0 ? t("catalog.learners", { n: learners }) : t("catalog.noLearners")}
        </p>
        {course.isDemo && <p className="mt-1 text-xs text-muted">{t("common.demo")}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <EnrollButton courseId={course.id} enrolled={enrolled} />
          {canOpen && next && (
            <Link href={`/lessons/${next.id}`} className="btn btn-primary">
              {done > 0 ? t("course.continue") : t("course.start")}
            </Link>
          )}
        </div>
        {canOpen && visible.length > 0 && (
          <div className="mt-4 max-w-md">
            <ProgressBar value={done} max={visible.length} label={t("course.progress", { done, total: visible.length })} text={`${Math.round((done / visible.length) * 100)}%`} />
          </div>
        )}
        </div>
      </header>

      <section aria-labelledby="lessons">
        <h2 id="lessons" className="mb-3 text-xl font-bold">
          {t("course.lessons")}
        </h2>
        {!canOpen && <p className="mb-3 rounded-xl border border-border p-3">{t("course.enrollFirst")}</p>}
        <ol className="space-y-2">
          {visible.map((l) => {
            const state = l.progress?.masteredAt ? "mastered" : l.progress?.completedAt ? "done" : "new";
            const Icon = state === "mastered" ? Star : state === "done" ? CheckCircle2 : Circle;
            const stateLabel = t(state === "mastered" ? "course.lessonMastered" : state === "done" ? "course.lessonDone" : "course.lessonNew");
            return (
              <li key={l.id} className="card flex flex-wrap items-center gap-3 p-3">
                <Icon aria-hidden="true" className={state === "new" ? "text-muted" : "text-success"} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold" lang={l.tr?.isFallback ? l.tr.locale : undefined}>
                    {l.position}. {l.tr?.title}
                  </p>
                  <p className="text-sm text-muted">
                    {stateLabel} · {formatDuration(locale, l.estMinutes)}
                    {l.labKey ? ` · ${t("course.format.lab")}` : ""}
                  </p>
                </div>
                {canOpen && (
                  <Link href={`/lessons/${l.id}`} className="btn btn-sm btn-secondary">
                    {t("common.open")}
                    <span className="sr-only">: {l.tr?.title}</span>
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section aria-labelledby="goals" className="card p-4">
          <h2 id="goals" className="text-lg font-bold">
            {t("course.goals")}
          </h2>
          <ul className="ml-5 mt-2 list-disc space-y-1" lang={langAttr}>
            {tr.goals.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
          <h3 className="mt-3 font-bold">{t("course.prerequisites")}</h3>
          <p lang={langAttr}>{tr.prerequisites}</p>
        </section>
        <section aria-labelledby="formats" className="card p-4">
          <h2 id="formats" className="text-lg font-bold">
            {t("course.formats")}
          </h2>
          <ul className="ml-5 mt-2 list-disc space-y-1">
            <li>{t("course.format.text")}</li>
            <li>{t("course.format.steps")}</li>
            {course.hasAccessibleLab && <li>{t("course.format.lab")}</li>}
            {course.offlineAvailable && <li>{t("course.format.offline")}</li>}
          </ul>
          <p className="mt-2 text-sm text-muted">{t("course.limitations")}</p>
          {canOpen && course.offlineAvailable && course.status === "published" && (
            <OfflineSaveButton courseSlug={course.slug} userId={user.id} lessonCount={visible.filter((l) => l.status === "published").length} />
          )}
        </section>
      </div>
    </article>
  );
}
