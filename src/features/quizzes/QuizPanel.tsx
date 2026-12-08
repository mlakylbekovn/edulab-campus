"use client";
import { CheckCircle2, RotateCcw, Sparkles, XCircle } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { useT } from "@/lib/i18n/client";
import { localeLabels } from "@/lib/i18n/config";
import type { TKey } from "@/lib/i18n/translate";
import { useOnline } from "@/features/offline/OfflineBanner";

type Question = { id: string; position: number; prompt: string; options: string[] };
type Active = { quizId: string; attemptId: string; attemptNo: number; questions: Question[]; idempotencyKey: string };
type Review = {
  questionId: string;
  prompt: string;
  options: string[];
  selectedIndex: number | null;
  correctIndex: number;
  isCorrect: boolean;
  explanation: string;
};
type Result = {
  attemptId: string;
  attemptNo: number;
  score: number;
  total: number;
  pointsAwarded: number;
  alreadyRewarded: boolean;
  mastered: boolean;
  achievements: string[];
  review: Review[];
};
type PastAttempt = { attemptId: string; quizId: string; attemptNo: number; status: string; score: number | null; total: number | null; submittedAt: string | null };

const draftKey = (attemptId: string) => `edulab.quizdraft.${attemptId}`;
const newKey = () => (crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`).toString();

export function QuizPanel({ lessonId, assignmentId, aiAvailable }: { lessonId: string; assignmentId: string | null; aiAvailable: boolean }) {
  const { t, locale } = useT();
  const localeTag = localeLabels[locale].bcp47;
  const online = useOnline();
  const base = useId();
  const [active, setActive] = useState<Active | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [oneAtATime, setOneAtATime] = useState(true);
  const [current, setCurrent] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [past, setPast] = useState<PastAttempt[]>([]);
  const [busy, setBusy] = useState<"generate" | "submit" | "retake" | null>(null);
  const [error, setError] = useState<TKey | null>(null);
  const [missing, setMissing] = useState<number | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const resultRef = useRef<HTMLHeadingElement>(null);

  function loadPast() {
    return fetch(`/api/quiz?lessonId=${lessonId}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setPast(d.attempts))
      .catch(() => {});
  }
  useEffect(() => {
    let live = true;
    fetch(`/api/quiz?lessonId=${lessonId}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => live && d && setPast(d.attempts))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [lessonId]);

  // Keep draft answers through reloads within this tab session (cleared on sign-out).
  useEffect(() => {
    if (active) sessionStorage.setItem(draftKey(active.attemptId), JSON.stringify(answers));
  }, [active, answers]);

  function start(data: Omit<Active, "idempotencyKey">) {
    const saved = sessionStorage.getItem(draftKey(data.attemptId));
    setAnswers(saved ? JSON.parse(saved) : {});
    setActive({ ...data, idempotencyKey: newKey() });
    setResult(null);
    setCurrent(0);
    setMissing(null);
    requestAnimationFrame(() => headingRef.current?.focus());
  }

  async function generate() {
    setBusy("generate");
    setError(null);
    try {
      const r = await fetch("/api/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lessonId, assignmentId }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        setError(d.error === "unavailable" ? "quiz.unavailable" : d.error === "limit" ? "quiz.limit" : d.error === "failed" ? "quiz.failed" : "common.error");
        return;
      }
      start(d);
    } catch {
      setError("common.error");
    } finally {
      setBusy(null);
    }
  }

  async function retake(quizId: string) {
    setBusy("retake");
    setError(null);
    try {
      const r = await fetch(`/api/quiz/${quizId}/retake`, { method: "POST" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) return setError("common.error");
      start(d);
    } catch {
      setError("common.error");
    } finally {
      setBusy(null);
    }
  }

  async function submit() {
    if (!active) return;
    const unanswered = active.questions.filter((q) => answers[q.id] === undefined).length;
    if (unanswered > 0) {
      setMissing(unanswered);
      const firstMissing = active.questions.findIndex((q) => answers[q.id] === undefined);
      if (oneAtATime) setCurrent(firstMissing);
      requestAnimationFrame(() => document.getElementById(`${base}-q-${active.questions[firstMissing].id}`)?.focus());
      return;
    }
    setMissing(null);
    setBusy("submit");
    setError(null);
    try {
      const r = await fetch(`/api/quiz/attempts/${active.attemptId}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answers: active.questions.map((q) => ({ questionId: q.id, selectedIndex: answers[q.id] })),
          idempotencyKey: active.idempotencyKey,
        }),
      });
      if (!r.ok) {
        // Answers stay on the page; the same request (same key) can be sent again safely.
        setError(navigator.onLine ? "common.error" : "common.offline");
        return;
      }
      const d: Result = await r.json();
      sessionStorage.removeItem(draftKey(active.attemptId));
      setResult(d);
      loadPast();
      requestAnimationFrame(() => resultRef.current?.focus());
    } catch {
      setError(navigator.onLine ? "common.error" : "common.offline");
    } finally {
      setBusy(null);
    }
  }

  const question = (q: Question, i: number) => (
    <fieldset key={q.id} className="card p-4" aria-describedby={missing && answers[q.id] === undefined ? `${base}-missing` : undefined}>
      <legend id={`${base}-q-${q.id}`} tabIndex={-1} className="px-1 font-bold">
        <span className="block text-sm text-muted">{t("quiz.questionOf", { n: i + 1, total: active!.questions.length })}</span>
        {q.prompt}
      </legend>
      <div className="mt-2 space-y-2">
        {q.options.map((o, oi) => (
          <label key={oi} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-border px-3 py-2 has-[:checked]:border-accent has-[:checked]:bg-surface-2">
            <input
              type="radio"
              name={`${base}-${q.id}`}
              value={oi}
              checked={answers[q.id] === oi}
              onChange={() => setAnswers((a) => ({ ...a, [q.id]: oi }))}
              className="h-5 w-5 shrink-0 accent-[var(--accent)]"
            />
            <span>{o}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );

  return (
    <section aria-labelledby={`${base}-title`} className="space-y-4">
      <h2 id={`${base}-title`} className="text-xl font-bold">
        {t("quiz.title")}
      </h2>
      <p className="text-muted">{t("quiz.intro")}</p>

      {error && (
        <p role="alert" className="rounded-xl border-2 border-warning p-3 font-semibold">
          {t(error)}
        </p>
      )}
      {!aiAvailable && !active && <p className="rounded-xl border border-border p-3">{t("quiz.unavailable")}</p>}

      {!active && !result && (
        <button type="button" className="btn btn-primary" onClick={generate} disabled={!aiAvailable || !online || busy !== null}>
          <Sparkles aria-hidden="true" size={18} /> {busy === "generate" ? t("quiz.generating") : t("quiz.create")}
        </button>
      )}
      <div role="status" className="sr-only">
        {busy === "generate" ? t("quiz.generating") : busy === "submit" ? t("quiz.submitting") : ""}
      </div>

      {active && !result && (
        <div className="space-y-4">
          <h3 ref={headingRef} tabIndex={-1} className="font-bold">
            {t("quiz.attempt", { n: active.attemptNo })}
          </h3>
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" checked={oneAtATime} onChange={(e) => setOneAtATime(e.target.checked)} className="h-5 w-5 accent-[var(--accent)]" />
            {t("quiz.oneAtATime")}
          </label>
          {oneAtATime ? (
            <>
              {question(active.questions[current], current)}
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn btn-secondary" disabled={current === 0} onClick={() => (setCurrent(current - 1), requestAnimationFrame(() => document.getElementById(`${base}-q-${active.questions[current - 1].id}`)?.focus()))}>
                  {t("common.prev")}
                </button>
                {current < active.questions.length - 1 && (
                  <button type="button" className="btn btn-secondary" onClick={() => (setCurrent(current + 1), requestAnimationFrame(() => document.getElementById(`${base}-q-${active.questions[current + 1].id}`)?.focus()))}>
                    {t("common.next")}
                  </button>
                )}
              </div>
            </>
          ) : (
            active.questions.map((q, i) => question(q, i))
          )}
          {missing !== null && (
            <p id={`${base}-missing`} role="alert" className="font-semibold text-danger">
              {t("quiz.answerAll", { n: missing })}
            </p>
          )}
          <p className="text-sm text-muted">{t("quiz.draftKept")}</p>
          <button type="button" className="btn btn-primary" onClick={submit} disabled={busy !== null || !online}>
            {busy === "submit" ? t("quiz.submitting") : t("quiz.submit")}
          </button>
        </div>
      )}

      {result && (
        <div className="space-y-4">
          <h3 ref={resultRef} tabIndex={-1} className="text-2xl font-extrabold">
            {t("quiz.result", { score: result.score, total: result.total })}
          </h3>
          <p className="font-semibold">
            {result.pointsAwarded > 0 ? t("quiz.pointsEarned", { n: result.pointsAwarded }) : result.alreadyRewarded ? t("quiz.noNewPoints") : ""}
            {result.mastered ? ` ${t("lesson.mastered")}.` : ""}
            {result.achievements.map((a) => ` ${t("ach.newUnlocked", { name: t(`ach.${a}.name` as TKey) })}`).join("")}
          </p>
          <ol className="space-y-3">
            {result.review.map((r, i) => (
              <li key={r.questionId} className="card p-4">
                <p className="font-bold">
                  {i + 1}. {r.prompt}
                </p>
                <p className={`mt-1 flex items-center gap-2 font-semibold ${r.isCorrect ? "text-success" : "text-danger"}`}>
                  {r.isCorrect ? <CheckCircle2 aria-hidden="true" size={18} /> : <XCircle aria-hidden="true" size={18} />}
                  {r.isCorrect ? t("quiz.correct") : t("quiz.incorrect")}
                </p>
                {r.selectedIndex !== null && <p>{t("quiz.yourAnswer", { answer: r.options[r.selectedIndex] })}</p>}
                {!r.isCorrect && <p>{t("quiz.rightAnswer", { answer: r.options[r.correctIndex] })}</p>}
                <p className="mt-1">
                  <span className="font-semibold">{t("quiz.explanation")}: </span>
                  {r.explanation}
                </p>
                {!r.isCorrect && <p className="mt-1 text-sm text-muted">{t("quiz.review")}</p>}
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-secondary" onClick={() => retake(active!.quizId)} disabled={busy !== null || !online}>
              <RotateCcw aria-hidden="true" size={16} /> {t("quiz.retake")}
            </button>
            <button type="button" className="btn btn-ghost" onClick={generate} disabled={!aiAvailable || busy !== null || !online}>
              <Sparkles aria-hidden="true" size={16} /> {busy === "generate" ? t("quiz.generating") : t("quiz.create")}
            </button>
          </div>
        </div>
      )}

      {past.filter((p) => p.status === "submitted").length > 0 && (
        <section aria-labelledby={`${base}-past`} className="card p-4">
          <h3 id={`${base}-past`} className="font-bold">
            {t("quiz.previous")}
          </h3>
          <ul className="mt-2 space-y-1">
            {past
              .filter((p) => p.status === "submitted")
              .map((p) => (
                <li key={p.attemptId}>
                  {p.submittedAt && <time dateTime={p.submittedAt}>{new Date(p.submittedAt).toLocaleString(localeTag, { dateStyle: "short", timeStyle: "short" })}</time>}
                  {" · "}
                  {t("quiz.attempt", { n: p.attemptNo })}: {t("quiz.result", { score: p.score ?? 0, total: p.total ?? 0 })}
                </li>
              ))}
          </ul>
        </section>
      )}
    </section>
  );
}
