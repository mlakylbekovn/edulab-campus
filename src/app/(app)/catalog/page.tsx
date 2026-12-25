import type { Metadata } from "next";
import Link from "next/link";
import { CloudDownload, FileText, FlaskConical, Search } from "lucide-react";
import { SubjectCover } from "@/components/ui/SubjectCover";
import { EnrollButton } from "@/features/learning/components/EnrollButton";
import { getCatalog } from "@/features/learning/server/content";
import { requireUser } from "@/lib/auth/session";
import { levelKey, subjectKey } from "@/lib/i18n/keys";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("catalog.title") };
}

const SUBJECTS = ["chemistry", "physics", "math", "languages"] as const;

export default async function CatalogPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser();
  const { t, locale } = await getT();
  const sp = await searchParams;
  const q = (sp.q ?? "").slice(0, 100);
  const subject = SUBJECTS.includes(sp.subject as never) ? sp.subject : undefined;
  const filters = { text: sp.text === "1", lab: sp.lab === "1", offline: sp.offline === "1" };
  const courses = await getCatalog(locale, user.id, { q, subject, ...filters });

  const qs = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { q: q || undefined, subject, text: filters.text ? "1" : undefined, lab: filters.lab ? "1" : undefined, offline: filters.offline ? "1" : undefined, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/catalog?${s}` : "/catalog";
  };

  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-extrabold">{t("catalog.title")}</h1>

      <form role="search" action="/catalog" method="get" className="space-y-3">
        {subject && <input type="hidden" name="subject" value={subject} />}
        <div className="flex gap-2">
          <label htmlFor="catalog-q" className="sr-only">
            {t("catalog.search")}
          </label>
          <input id="catalog-q" name="q" type="search" defaultValue={q} placeholder={t("catalog.search")} className="field" />
          <button type="submit" className="btn btn-primary shrink-0">
            <Search aria-hidden="true" size={18} />
            <span className="sr-only">{t("catalog.search")}</span>
          </button>
        </div>
        <fieldset>
          <legend className="mb-1 text-sm font-semibold">{t("catalog.formats")}</legend>
          <div className="flex flex-wrap items-center gap-2">
            {(["text", "lab", "offline"] as const).map((f) => (
              <label key={f} className="toggle-chip">
                <input type="checkbox" name={f} value="1" defaultChecked={filters[f]} className="h-5 w-5 accent-[var(--accent)]" />
                {t(`catalog.filter.${f}`)}
              </label>
            ))}
            <button type="submit" className="btn btn-secondary">
              {t("catalog.apply")}
            </button>
          </div>
        </fieldset>
      </form>

      <nav aria-label={t("catalog.categories")}>
        <ul className="flex flex-wrap gap-2">
          <li>
            <Link href={qs({ subject: undefined })} aria-current={!subject ? "page" : undefined} className={`btn btn-sm ${!subject ? "btn-primary" : "btn-ghost"}`}>
              {t("catalog.all")}
            </Link>
          </li>
          {SUBJECTS.map((s) => (
            <li key={s}>
              <Link href={qs({ subject: s })} aria-current={subject === s ? "page" : undefined} className={`btn btn-sm ${subject === s ? "btn-primary" : "btn-ghost"}`}>
                {t(subjectKey(s))}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <p role="status" className="text-sm text-muted">
        {t("catalog.results", { n: courses.length })}
        {courses.some((c) => c.isDemo) && ` · ${t("common.demo")}`}
      </p>

      {courses.length === 0 ? (
        <p className="card p-4">{t("catalog.empty")}</p>
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {courses.map((c) => (
            <li key={c.id} className="card course-card flex flex-col">
              <SubjectCover subject={c.subject} className="aspect-[2/1]" />
              <div className="flex flex-1 flex-col p-4">
              <p className="text-sm text-muted">
                {t(subjectKey(c.subject))} · {t(levelKey(c.level))}
                {c.gradeFrom && c.gradeTo ? ` · ${t("grade.range", { from: c.gradeFrom, to: c.gradeTo })}` : ""}
              </p>
              <h2 className="mt-1 text-xl font-bold">
                <Link href={`/courses/${c.slug}`} className="hover:underline" lang={c.tr.isFallback ? c.tr.locale : undefined}>
                  {c.tr.title}
                </Link>
              </h2>
              {c.tr.isFallback && <p className="text-xs text-warning">{t("common.languageOriginal", { lang: c.tr.locale.toUpperCase() })}</p>}
              <p className="mt-1 flex-1 text-muted" lang={c.tr.isFallback ? c.tr.locale : undefined}>
                {c.tr.description}
              </p>
              <ul className="mt-3 flex flex-wrap gap-2" aria-label={t("course.formats")}>
                {c.hasTextVersion && <li className="chip"><FileText aria-hidden="true" size={14} />{t("catalog.filter.text")}</li>}
                {c.hasAccessibleLab && <li className="chip"><FlaskConical aria-hidden="true" size={14} />{t("catalog.filter.lab")}</li>}
                {c.offlineAvailable && <li className="chip"><CloudDownload aria-hidden="true" size={14} />{t("catalog.filter.offline")}</li>}
              </ul>
              <p className="mt-3 text-sm text-muted">
                {t("catalog.lessons", { n: c.lessonCount })}
                {c.learners > 0 && ` · ${t("catalog.learners", { n: c.learners })}`} · {t("catalog.teacher", { name: c.ownerName })}
              </p>
              <div className="mt-3 flex flex-wrap items-start gap-2">
                <Link href={`/courses/${c.slug}`} className="btn btn-sm btn-secondary">
                  {t("catalog.open")}
                </Link>
                <EnrollButton courseId={c.id} enrolled={c.enrolled} />
              </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
