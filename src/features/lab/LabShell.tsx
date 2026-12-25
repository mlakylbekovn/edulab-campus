"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { CheckCircle2, Pause, Play, RotateCcw } from "lucide-react";
import { checkLabAnswerAction, completeLabAction } from "@/app/actions/lab";
import { useT } from "@/lib/i18n/client";
import type { TKey } from "@/lib/i18n/translate";
import { ReadAloud } from "@/features/learning/components/ReadAloud";
import { useOnline } from "@/features/offline/OfflineBanner";
import { AtomDiagram2D } from "./AtomDiagram2D";
import { labTasks, PARTICLE_KINDS, particleInfo, type ParticleKind } from "./atom-model";
import { hasWebGL } from "./webgl";

const Atom3D = dynamic(() => import("./Atom3D").then((m) => m.Atom3D), {
  ssr: false,
  loading: () => <Loading3D />,
});

function Loading3D() {
  const { t } = useT();
  return (
    <p role="status" className="p-6 text-muted">
      {t("lab.loading3d")}
    </p>
  );
}

const noop = () => () => {};

export function LabShell({ lessonId, initialView }: { lessonId: string; initialView: "2d" | "3d" }) {
  const { t, locale } = useT();
  const online = useOnline();
  const webgl = useSyncExternalStore(noop, hasWebGL, () => true);
  const [view, setView] = useState<"2d" | "3d">(initialView);
  const [selected, setSelected] = useState<ParticleKind | null>(null);
  const [taskIdx, setTaskIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, ParticleKind>>({});
  const [results, setResults] = useState<Record<string, boolean>>({});
  const [paused, setPaused] = useState(false);
  const [finishMsg, setFinishMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [checking, startCheck] = useTransition();
  const [finishing, startFinish] = useTransition();
  const taskHeading = useRef<HTMLHeadingElement>(null);
  const announceRef = useRef<HTMLParagraphElement>(null);
  const effectiveView = view === "3d" && webgl ? "3d" : "2d";

  // Keep state across reloads within the tab (cleared on sign-out).
  useEffect(() => {
    sessionStorage.setItem(`edulab.lab.atom.${lessonId}`, JSON.stringify({ answers, results, taskIdx }));
  }, [answers, results, taskIdx, lessonId]);

  const labels = Object.fromEntries(PARTICLE_KINDS.map((k) => [k, particleInfo[k].name[locale]])) as Record<ParticleKind, string>;
  const task = labTasks[taskIdx];
  const done = labTasks.filter((x) => results[x.id]).length;

  function choose(k: ParticleKind) {
    setSelected(k);
    if (announceRef.current) announceRef.current.textContent = t("lab.selected", { name: labels[k] });
  }

  function goTask(i: number) {
    setTaskIdx(i);
    requestAnimationFrame(() => taskHeading.current?.focus());
  }

  function check() {
    const a = answers[task.id];
    if (!a) return;
    startCheck(async () => {
      const r = await checkLabAnswerAction(task.id, a).catch(() => null);
      if (r?.ok) setResults((x) => ({ ...x, [task.id]: r.correct }));
    });
  }

  function finish() {
    startFinish(async () => {
      const r = await completeLabAction(lessonId, answers, effectiveView).catch(() => null);
      if (r?.ok) {
        let text = r.points > 0 ? t("lab.finished", { n: r.points }) : t("lab.finishedNoPoints");
        for (const a of r.achievements) text += ` ${t("ach.newUnlocked", { name: t(`ach.${a}.name` as TKey) })}`;
        setFinishMsg({ text, ok: true });
      } else setFinishMsg({ text: r && "error" in r && r.error === "incomplete" ? t("lab.answerAll") : t("common.error"), ok: false });
    });
  }

  const info = selected ? particleInfo[selected] : null;

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-3xl font-extrabold">{t("lab.title")}</h1>
        <p className="mt-1">{t("lab.goal")}</p>
        <p className="mt-2 rounded-xl border border-border p-3 text-sm">{t("lab.modelNote")}</p>
      </header>

      <fieldset>
        <legend className="mb-1 font-semibold">{t("lab.view")}</legend>
        <div className="flex flex-wrap gap-2">
          {(["2d", "3d"] as const).map((v) => (
            <label key={v} className={`btn btn-sm ${effectiveView === v ? "btn-primary" : "btn-ghost"} ${v === "3d" && !webgl ? "opacity-60" : ""}`}>
              <input type="radio" name="lab-view" className="sr-only" checked={effectiveView === v} disabled={v === "3d" && !webgl} onChange={() => setView(v)} />
              {t(`lab.view.${v}`)}
            </label>
          ))}
        </div>
        <p className="mt-1 text-sm text-muted">
          {t("lab.sameResult")} {webgl ? t("lab.load3dNote") : t("lab.noWebgl")}
        </p>
      </fieldset>

      <div className="grid gap-5 lg:grid-cols-2">
        <section aria-labelledby="lab-visual" className="card p-3">
          <h2 id="lab-visual" className="sr-only">
            {t("lab.diagram")}
          </h2>
          {effectiveView === "3d" ? (
            <Atom3D selected={selected} onSelect={choose} labels={labels} />
          ) : (
            <>
              <AtomDiagram2D selected={selected} onSelect={choose} labels={labels} />
              <p className="mt-2 text-sm">{t("lab.diagramDesc")}</p>
            </>
          )}
        </section>

        <section aria-labelledby="lab-parts" className="card space-y-3 p-4">
          <h2 id="lab-parts" className="text-lg font-bold">
            {t("lab.particles")}
          </h2>
          <ul className="flex flex-wrap gap-2">
            {PARTICLE_KINDS.map((k) => (
              <li key={k}>
                <button type="button" aria-pressed={selected === k} onClick={() => choose(k)} className={`btn ${selected === k ? "btn-primary" : "btn-secondary"}`}>
                  {selected === k && <CheckCircle2 aria-hidden="true" size={16} />}
                  {t("lab.particleCount", { name: labels[k], n: particleInfo[k].count })}
                </button>
              </li>
            ))}
          </ul>
          <p ref={announceRef} role="status" className="sr-only" />
          {!info && <p className="rounded-2xl border-2 border-dashed border-line p-4 text-muted">{t("lab.pickHint")}</p>}
          {info && (
            <div className="space-y-1">
              <h3 className="text-xl font-bold">{info.name[locale]}</h3>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                <dt className="font-semibold">{t("lab.charge")}</dt>
                <dd>{info.charge}</dd>
                <dt className="font-semibold">{t("lab.location")}</dt>
                <dd>{info.location[locale]}</dd>
                <dt className="font-semibold">{t("lab.mass")}</dt>
                <dd>{info.mass[locale]}</dd>
              </dl>
              <p>{info.description[locale]}</p>
              <ReadAloud lang={locale} text={`${info.name[locale]}. ${t("lab.charge")}: ${info.charge}. ${info.location[locale]}. ${info.description[locale]}`} />
            </div>
          )}
        </section>
      </div>

      <section aria-labelledby="lab-tasks" className="card space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="lab-tasks" className="text-lg font-bold">
            {t("lab.tasks")} — {t("lab.progress", { done, total: labTasks.length })}
          </h2>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setPaused((p) => !p)} aria-pressed={paused}>
            {paused ? <Play aria-hidden="true" size={16} /> : <Pause aria-hidden="true" size={16} />}
            {paused ? t("lab.resume") : t("lab.pause")}
          </button>
        </div>
        {!online && <p className="text-sm font-semibold text-warning">{t("lab.offline")}</p>}
        {paused ? (
          <p role="status">{t("lab.paused")}</p>
        ) : (
          <div className="space-y-3">
            <fieldset>
              <legend>
                <h3 ref={taskHeading} tabIndex={-1} className="text-sm font-bold text-muted">
                  {t("lab.taskOf", { n: taskIdx + 1, total: labTasks.length })}
                </h3>
                <span className="mt-1 block text-lg font-semibold">{task.prompt[locale]}</span>
              </legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {PARTICLE_KINDS.map((k) => (
                  <label key={k} className="flex min-h-11 items-center gap-2 rounded-xl border border-border px-3 has-[:checked]:border-accent has-[:checked]:bg-surface-2">
                    <input
                      type="radio"
                      name={`task-${task.id}`}
                      checked={answers[task.id] === k}
                      onChange={() => {
                        setAnswers((a) => ({ ...a, [task.id]: k }));
                        setResults((r) => {
                          const n = { ...r };
                          delete n[task.id];
                          return n;
                        });
                      }}
                      className="h-5 w-5 accent-[var(--accent)]"
                    />
                    {labels[k]}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-primary" onClick={check} disabled={!answers[task.id] || checking || !online}>
                {t("lab.check")}
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setAnswers((a) => {
                    const n = { ...a };
                    delete n[task.id];
                    return n;
                  });
                  setResults((r) => {
                    const n = { ...r };
                    delete n[task.id];
                    return n;
                  });
                }}
              >
                <RotateCcw aria-hidden="true" size={16} /> {t("lab.repeatStep")}
              </button>
            </div>
            <p role="status" className={`font-semibold ${results[task.id] === false ? "text-warning" : "text-success"}`}>
              {results[task.id] === true ? `✓ ${t("lab.correct")}` : results[task.id] === false ? `⟲ ${t("lab.tryAgain")}` : ""}
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-sm btn-secondary" disabled={taskIdx === 0} onClick={() => goTask(taskIdx - 1)}>
                {t("common.prev")}
              </button>
              <button type="button" className="btn btn-sm btn-secondary" disabled={taskIdx === labTasks.length - 1} onClick={() => goTask(taskIdx + 1)}>
                {t("common.next")}
              </button>
            </div>
          </div>
        )}
        <div className="border-t border-border pt-3">
          <button type="button" className="btn btn-primary" onClick={finish} disabled={done < labTasks.length || finishing || !online || finishMsg?.ok === true}>
            {t("lab.finish")}
          </button>
          {done < labTasks.length && <p className="mt-1 text-sm text-muted">{t("lab.answerAll")}</p>}
          <p role="status" className={`mt-2 font-semibold ${finishMsg?.ok === false ? "text-danger" : "text-success"}`}>
            {finishMsg?.text}
          </p>
        </div>
      </section>

      <Link href={`/lessons/${lessonId}`} className="btn btn-ghost">
        {t("lab.backToLesson")}
      </Link>
    </div>
  );
}
