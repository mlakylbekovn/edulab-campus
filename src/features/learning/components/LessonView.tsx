"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, FlaskConical } from "lucide-react";
import { completeLessonAction, saveLessonPositionAction } from "@/app/actions/learning";
import { Tabs } from "@/components/ui/Tabs";
import { useT } from "@/lib/i18n/client";
import type { Locale } from "@/lib/i18n/config";
import type { TKey } from "@/lib/i18n/translate";
import { useOnline } from "@/features/offline/OfflineBanner";
import { TutorChat } from "@/features/tutor/TutorChat";
import { QuizPanel } from "@/features/quizzes/QuizPanel";
import { ReadAloud } from "./ReadAloud";

export type LessonData = {
  id: string;
  courseSlug: string;
  courseTitle: string;
  contentLocale: Locale;
  isFallback: boolean;
  title: string;
  objective: string;
  plan: string[];
  sections: { heading: string; text: string }[];
  steps: string[];
  example: string;
  figures: { title: string; description: string }[];
  glossary: { term: string; definition: string }[];
  labKey: string | null;
  nextLessonId: string | null;
  completed: boolean;
  mastered: boolean;
  lastStep: number;
  viewMode: "text" | "steps";
  assignmentId: string | null;
  aiAvailable: boolean;
};

export function LessonView({ data }: { data: LessonData }) {
  const { t } = useT();
  const router = useRouter();
  const sp = useSearchParams();
  const online = useOnline();
  const initialTab = ["lesson", "tutor", "quiz"].includes(sp.get("tab") ?? "") ? sp.get("tab")! : "lesson";
  const [tab, setTab] = useState(initialTab);
  const [mode, setMode] = useState<"text" | "steps">(data.viewMode);
  const [step, setStep] = useState(Math.min(data.lastStep, Math.max(0, data.steps.length - 1)));
  const [completed, setCompleted] = useState(data.completed);
  const [status, setStatus] = useState<{ text: string; tone: "ok" | "error" } | null>(null);
  const [pending, start] = useTransition();
  const stepHeadingRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);
  const lang = data.isFallback ? data.contentLocale : undefined;

  // Persist reading position (debounced). Never blocks reading, never penalises pauses.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const h = setTimeout(() => {
      if (navigator.onLine) saveLessonPositionAction(data.id, step, mode).catch(() => {});
    }, 800);
    return () => clearTimeout(h);
  }, [data.id, step, mode]);

  function goStep(n: number) {
    setStep(n);
    requestAnimationFrame(() => stepHeadingRef.current?.focus());
  }

  function complete() {
    if (!navigator.onLine) {
      setStatus({ text: t("lesson.offlineComplete"), tone: "error" });
      return;
    }
    start(async () => {
      const r = await completeLessonAction(data.id).catch(() => null);
      if (r?.ok) {
        setCompleted(true);
        let text = r.points > 0 ? t("lesson.completedPoints", { n: r.points }) : t("lesson.completed");
        for (const a of r.achievements) text += ` ${t("ach.newUnlocked", { name: t(`ach.${a}.name` as TKey) })}`;
        setStatus({ text, tone: "ok" });
        router.refresh();
      } else {
        setStatus({ text: t("common.notSaved") + ". " + t("common.error"), tone: "error" });
      }
    });
  }

  const fullText = [data.title, data.objective, ...data.sections.map((s) => `${s.heading}. ${s.text}`), data.example].join("\n\n");

  const lessonPanel = (
    <div className="space-y-5">
      <section aria-labelledby="objective" className="card p-4">
        <h2 id="objective" className="font-bold">
          {t("lesson.objective")}
        </h2>
        <p lang={lang}>{data.objective}</p>
        {data.plan.length > 0 && (
          <>
            <h3 className="mt-3 font-bold">{t("lesson.plan")}</h3>
            <ol className="ml-5 list-decimal" lang={lang}>
              {data.plan.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ol>
          </>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <fieldset className="flex flex-wrap items-center gap-2">
          <legend className="sr-only">{t("lesson.view")}</legend>
          {(["text", "steps"] as const).map((m) => (
            <label key={m} className={`btn btn-sm ${mode === m ? "btn-primary" : "btn-ghost"}`}>
              <input type="radio" name="view-mode" className="sr-only" checked={mode === m} onChange={() => setMode(m)} />
              {t(m === "text" ? "lesson.view.text" : "lesson.view.steps")}
            </label>
          ))}
        </fieldset>
        <ReadAloud text={mode === "steps" ? data.steps[step] ?? "" : fullText} lang={data.contentLocale} />
      </div>

      {mode === "text" ? (
        <div className="prose-read space-y-5" lang={lang}>
          {data.sections.map((s, i) => (
            <section key={i} aria-labelledby={`sec-${i}`}>
              <h2 id={`sec-${i}`} className="text-xl font-bold">
                {s.heading}
              </h2>
              <p className="mt-1">{s.text}</p>
            </section>
          ))}
        </div>
      ) : (
        <section aria-labelledby="step-heading" className="card prose-read p-5">
          <h2 id="step-heading" ref={stepHeadingRef} tabIndex={-1} className="text-sm font-bold text-muted">
            {t("lesson.stepOf", { n: step + 1, total: data.steps.length })}
          </h2>
          <p className="mt-2 text-xl leading-relaxed" lang={lang}>
            {data.steps[step]}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="btn btn-secondary" disabled={step === 0} onClick={() => goStep(step - 1)}>
              <ArrowLeft aria-hidden="true" size={18} /> {t("common.prev")}
            </button>
            <button type="button" className="btn btn-primary" disabled={step >= data.steps.length - 1} onClick={() => goStep(step + 1)}>
              {t("common.next")} <ArrowRight aria-hidden="true" size={18} />
            </button>
          </div>
        </section>
      )}

      {data.example && (
        <section aria-labelledby="example" className="card prose-read p-4">
          <h2 id="example" className="font-bold">
            {t("lesson.example")}
          </h2>
          <p lang={lang}>{data.example}</p>
        </section>
      )}

      {data.figures.length > 0 && (
        <section aria-labelledby="figures" className="card prose-read p-4">
          <h2 id="figures" className="font-bold">
            {t("lesson.figures")}
          </h2>
          {data.figures.map((f) => (
            <div key={f.title} className="mt-2" lang={lang}>
              <h3 className="font-semibold">{f.title}</h3>
              <p>{f.description}</p>
            </div>
          ))}
        </section>
      )}

      {data.labKey && (
        <Link href={`/lab/${data.labKey}?lesson=${data.id}`} className="btn btn-secondary">
          <FlaskConical aria-hidden="true" size={18} /> {t("lesson.openLab")}
        </Link>
      )}

      {data.glossary.length > 0 && (
        <section aria-labelledby="glossary" className="card p-4">
          <h2 id="glossary" className="font-bold">
            {t("lesson.glossary")}
          </h2>
          <dl className="mt-2 space-y-2" lang={lang}>
            {data.glossary.map((g) => (
              <div key={g.term}>
                <dt className="font-semibold">{g.term}</dt>
                <dd className="text-muted">{g.definition}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <section aria-labelledby="finish" className="card p-4">
        <h2 id="finish" className="sr-only">
          {t("lesson.complete")}
        </h2>
        {completed ? (
          <p className="flex items-center gap-2 font-bold text-success">
            <CheckCircle2 aria-hidden="true" /> {t("lesson.completed")}
          </p>
        ) : (
          <button type="button" className="btn btn-primary" onClick={complete} disabled={pending}>
            {pending ? t("common.saving") : t("lesson.complete")}
          </button>
        )}
        <p className="mt-2 text-sm text-muted">{t("lesson.completedNote")}</p>
        <p role="status" className={`mt-2 font-semibold ${status?.tone === "error" ? "text-danger" : "text-success"}`}>
          {status?.text}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href={`/courses/${data.courseSlug}`} className="btn btn-sm btn-ghost">
            {t("lesson.backToCourse")}
          </Link>
          {data.nextLessonId && (
            <Link href={`/lessons/${data.nextLessonId}`} className="btn btn-sm btn-secondary">
              {t("lesson.next")} <ArrowRight aria-hidden="true" size={16} />
            </Link>
          )}
        </div>
      </section>
    </div>
  );

  return (
    <article>
      <nav aria-label="breadcrumb" className="text-sm">
        <Link href={`/courses/${data.courseSlug}`} className="link">
          {data.courseTitle}
        </Link>
      </nav>
      <h1 className="mb-1 mt-2 text-2xl font-extrabold sm:text-3xl" lang={lang}>
        {data.title}
      </h1>
      {data.isFallback && <p className="mb-2 text-sm text-warning">{t("common.languageOriginal", { lang: data.contentLocale.toUpperCase() })}</p>}
      {!online && <p className="mb-2 text-sm text-warning">{t("common.offline")}</p>}
      <Tabs
        label={t("lesson.tabs")}
        active={tab}
        onChange={setTab}
        tabs={[
          { id: "lesson", label: t("lesson.tab.lesson"), panel: lessonPanel },
          { id: "tutor", label: t("lesson.tab.tutor"), panel: <TutorChat lessonId={data.id} aiAvailable={data.aiAvailable} /> },
          {
            id: "quiz",
            label: t("lesson.tab.quiz"),
            panel: <QuizPanel lessonId={data.id} assignmentId={data.assignmentId} aiAvailable={data.aiAvailable} />,
          },
        ]}
      />
    </article>
  );
}
