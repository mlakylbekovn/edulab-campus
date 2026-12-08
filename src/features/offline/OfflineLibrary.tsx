"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { localeLabels } from "@/lib/i18n/config";
import { ReadAloud } from "@/features/learning/components/ReadAloud";
import { formatBytes, listPackages, supported, type OfflinePackage } from "./packages";

export function OfflineLibrary() {
  const { t, locale } = useT();
  const [pkgs, setPkgs] = useState<OfflinePackage[] | null>(null);
  const [course, setCourse] = useState<string | null>(null);
  const [lessonIdx, setLessonIdx] = useState<number | null>(null);
  const [mode, setMode] = useState<"text" | "steps">("text");
  const [step, setStep] = useState(0);
  const [note, setNote] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const navigated = useRef(false);
  const bcp = localeLabels[locale].bcp47;

  useEffect(() => {
    let live = true;
    const load = () =>
      (supported() ? listPackages() : Promise.resolve([])).then((p) => {
        if (live) setPkgs(p);
      });
    load();
    window.addEventListener("edulab:packages-changed", load);
    return () => {
      live = false;
      window.removeEventListener("edulab:packages-changed", load);
    };
  }, []);

  // Move focus to the new heading only after the user navigates inside the reader, not on page load.
  useEffect(() => {
    if (navigated.current) headingRef.current?.focus();
    navigated.current = true;
  }, [course, lessonIdx]);

  if (pkgs === null)
    return (
      <p role="status" className="text-muted">
        {t("common.loading")}
      </p>
    );

  const pkg = course ? pkgs.find((p) => p.slug === course) : null;

  // Package disappeared (e.g. the browser evicted the cache) — say so instead of failing silently.
  if (course && !pkg)
    return (
      <div className="card space-y-3 p-4">
        <p role="alert">{t("off.missing")}</p>
        <button type="button" className="btn btn-secondary" onClick={() => setCourse(null)}>
          {t("off.back")}
        </button>
      </div>
    );

  if (pkg && lessonIdx !== null) {
    const l = pkg.lessons[lessonIdx];
    const lang = l.contentLocale !== locale ? l.contentLocale : undefined;
    const steps = l.steps.length ? l.steps : l.sections.map((s) => `${s.heading}. ${s.text}`);
    return (
      <article className="space-y-4" lang={l.contentLocale}>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => (setLessonIdx(null), setNote(false))}>
          <ArrowLeft aria-hidden="true" size={16} /> {pkg.course.title}
        </button>
        <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-extrabold" lang={lang}>
          {l.title}
        </h1>
        <section className="card p-4">
          <h2 className="font-bold">{t("lesson.objective")}</h2>
          <p>{l.objective}</p>
        </section>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <fieldset className="flex flex-wrap gap-2">
            <legend className="sr-only">{t("lesson.view")}</legend>
            {(["text", "steps"] as const).map((m) => (
              <label key={m} className={`btn btn-sm ${mode === m ? "btn-primary" : "btn-ghost"}`}>
                <input type="radio" name="off-mode" className="sr-only" checked={mode === m} onChange={() => (setMode(m), setStep(0))} />
                {t(m === "text" ? "lesson.view.text" : "lesson.view.steps")}
              </label>
            ))}
          </fieldset>
          <ReadAloud lang={l.contentLocale} text={mode === "steps" ? steps[step] : [l.title, ...l.sections.map((s) => `${s.heading}. ${s.text}`), l.example].join("\n\n")} />
        </div>
        {mode === "text" ? (
          <div className="prose-read space-y-4">
            {l.sections.map((s, i) => (
              <section key={i}>
                <h2 className="text-xl font-bold">{s.heading}</h2>
                <p>{s.text}</p>
              </section>
            ))}
          </div>
        ) : (
          <section className="card prose-read p-5" aria-live="off">
            <h2 className="text-sm font-bold text-muted">{t("lesson.stepOf", { n: step + 1, total: steps.length })}</h2>
            <p className="mt-2 text-xl">{steps[step]}</p>
            <div className="mt-3 flex gap-2">
              <button type="button" className="btn btn-secondary" disabled={step === 0} onClick={() => setStep(step - 1)}>
                <ArrowLeft aria-hidden="true" size={16} /> {t("common.prev")}
              </button>
              <button type="button" className="btn btn-primary" disabled={step >= steps.length - 1} onClick={() => setStep(step + 1)}>
                {t("common.next")} <ArrowRight aria-hidden="true" size={16} />
              </button>
            </div>
          </section>
        )}
        {l.example && (
          <section className="card p-4">
            <h2 className="font-bold">{t("lesson.example")}</h2>
            <p>{l.example}</p>
          </section>
        )}
        {l.figures.length > 0 && (
          <section className="card p-4">
            <h2 className="font-bold">{t("lesson.figures")}</h2>
            {l.figures.map((f) => (
              <div key={f.title} className="mt-2">
                <h3 className="font-semibold">{f.title}</h3>
                <p>{f.description}</p>
              </div>
            ))}
          </section>
        )}
        {l.glossary.length > 0 && (
          <section className="card p-4">
            <h2 className="font-bold">{t("lesson.glossary")}</h2>
            <dl className="mt-2 space-y-1">
              {l.glossary.map((g) => (
                <div key={g.term}>
                  <dt className="font-semibold">{g.term}</dt>
                  <dd className="text-muted">{g.definition}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
        <section className="card space-y-2 p-4">
          <button type="button" className="btn btn-secondary" onClick={() => setNote(true)}>
            {t("lesson.complete")}
          </button>
          <p role="status" className="font-semibold">
            {note ? t("off.completeOffline") : ""}
          </p>
          {note && (
            <a className="link" href={`/lessons/${l.id}`}>
              {t("off.openOnline")}
            </a>
          )}
          <div className="flex flex-wrap gap-2">
            {lessonIdx > 0 && (
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => (setLessonIdx(lessonIdx - 1), setNote(false), setStep(0))}>
                {t("common.prev")}
              </button>
            )}
            {lessonIdx < pkg.lessons.length - 1 && (
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => (setLessonIdx(lessonIdx + 1), setNote(false), setStep(0))}>
                {t("lesson.next")}
              </button>
            )}
          </div>
        </section>
      </article>
    );
  }

  if (pkg)
    return (
      <div className="space-y-4" lang={pkg.locale}>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => setCourse(null)}>
          <ArrowLeft aria-hidden="true" size={16} /> {t("off.back")}
        </button>
        <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-extrabold">
          {pkg.course.title}
        </h1>
        <p className="text-muted">{pkg.course.description}</p>
        <p className="text-sm">{t("off.savedAt", { date: new Date(pkg.savedAt).toLocaleString(bcp) })}</p>
        <h2 className="text-lg font-bold">{t("off.lessonsList")}</h2>
        <ol className="space-y-2">
          {pkg.lessons.map((l, i) => (
            <li key={l.id} className="card flex flex-wrap items-center justify-between gap-2 p-3">
              <span className="font-semibold">
                {l.position}. {l.title}
              </span>
              <button type="button" className="btn btn-sm btn-primary" onClick={() => (setLessonIdx(i), setStep(0), setMode("text"))}>
                {t("off.read")}
                <span className="sr-only">: {l.title}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    );

  return (
    <div className="space-y-4">
      <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-extrabold">
        {t("off.library")}
      </h1>
      <p className="text-muted">{t("off.libraryIntro")}</p>
      <p className="rounded-xl border border-border p-3 text-sm">{t("off.limits")}</p>
      {pkgs.length === 0 ? (
        <p className="card p-4">{t("off.none")}</p>
      ) : (
        <ul className="space-y-2">
          {pkgs.map((p) => (
            <li key={p.slug} className="card flex flex-wrap items-center justify-between gap-2 p-4" lang={p.locale}>
              <div>
                <p className="font-bold">{p.course.title}</p>
                <p className="text-sm text-muted">
                  {t("catalog.lessons", { n: p.lessons.length })} · {formatBytes(p.size, bcp)} · {localeLabels[p.locale].native} · {t("off.savedAt", { date: new Date(p.savedAt).toLocaleDateString(bcp) })}
                </p>
              </div>
              <button type="button" className="btn btn-sm btn-primary" onClick={() => setCourse(p.slug)}>
                <BookOpen aria-hidden="true" size={16} /> {t("common.open")}
                <span className="sr-only">: {p.course.title}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
