"use client";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Plus, Sparkles, Trash2 } from "lucide-react";
import { saveLessonAction } from "@/app/actions/teacher";
import { useT } from "@/lib/i18n/client";
import { localeLabels, locales, type Locale } from "@/lib/i18n/config";
import type { TKey } from "@/lib/i18n/translate";
import { checkLesson, type LessonDraft } from "./checks";
import { StatusButton } from "./StatusButton";

type Props = {
  lessonId: string;
  status: string;
  editLocale: Locale;
  reviewStatus: string | null;
  initial: LessonDraft;
  estMinutes: number;
  aiAvailable: boolean;
};

const toLines = (a: string[]) => a.join("\n");
const fromLines = (s: string) => s.split("\n").map((x) => x.trim());
const glossToText = (g: LessonDraft["glossary"]) => g.map((x) => `${x.term} — ${x.definition}`).join("\n");
const textToGloss = (s: string) =>
  s
    .split("\n")
    .map((l) => l.split(/\s+[—–-]\s+/))
    .filter((p) => p[0]?.trim())
    .map(([term, ...rest]) => ({ term: term.trim(), definition: rest.join(" — ").trim() }));

export function LessonEditor(p: Props) {
  const { t, locale } = useT();
  const router = useRouter();
  const id = useId();
  const [d, setD] = useState<LessonDraft>(p.initial);
  const [glossText, setGlossText] = useState(glossToText(p.initial.glossary));
  const [minutes, setMinutes] = useState(p.estMinutes);
  const [dirty, setDirty] = useState(false);
  const [saveState, setSaveState] = useState<{ kind: "idle" | "saving" | "saved" | "error"; at?: string }>({ kind: "idle" });
  const [ai, setAi] = useState<{ topic: string; grade: string; variant: string }>({ topic: p.initial.title, grade: "7", variant: "steps" });
  const [aiBusy, setAiBusy] = useState(false);
  const [aiErr, setAiErr] = useState(false);
  const [suggestion, setSuggestion] = useState<LessonDraft | null>(null);
  const [aiMsg, setAiMsg] = useState("");
  const suggRef = useRef<HTMLHeadingElement>(null);
  const rev = useRef(0);
  const isDraft = p.status !== "published";

  function markDirty() {
    rev.current += 1;
    setDirty(true);
  }

  function update(patch: Partial<LessonDraft>) {
    setD((x) => ({ ...x, ...patch }));
    markDirty();
  }

  async function save() {
    setSaveState({ kind: "saving" });
    const startedAt = rev.current;
    // Each render's `save` closes over that render's state; the autosave effect re-arms on every change.
    const r = await saveLessonAction(p.lessonId, p.editLocale, { ...d, glossary: textToGloss(glossText), estMinutes: minutes }).catch(() => null);
    if (r?.ok) {
      setSaveState({ kind: "saved", at: new Date(r.savedAt).toLocaleTimeString(localeLabels[locale].bcp47, { hour: "2-digit", minute: "2-digit" }) });
      // Edits typed while saving stay "dirty" and are saved by the next autosave.
      if (rev.current === startedAt) setDirty(false);
    } else setSaveState({ kind: "error" });
  }

  // Autosave drafts only. It never moves focus and has no live announcements (errors only).
  useEffect(() => {
    if (!dirty || !isDraft) return;
    const h = setTimeout(save, 1500);
    return () => clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d, minutes, glossText, dirty, isDraft]);

  useEffect(() => {
    if (suggestion) suggRef.current?.focus();
  }, [suggestion]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  async function generate() {
    setAiBusy(true);
    setAiErr(false);
    setSuggestion(null);
    try {
      const r = await fetch("/api/teacher/ai-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lessonId: p.lessonId, topic: ai.topic, grade: Number(ai.grade), variant: ai.variant, locale: p.editLocale }),
      });
      if (!r.ok) throw new Error();
      setSuggestion(await r.json());
    } catch {
      setAiErr(true);
    } finally {
      setAiBusy(false);
    }
  }

  function insert() {
    if (!suggestion) return;
    setD(suggestion);
    setGlossText(glossToText(suggestion.glossary));
    markDirty();
    setSuggestion(null);
    setAiMsg(t("le.aiInserted"));
  }

  const issues = checkLesson({ ...d, glossary: textToGloss(glossText) });
  const field = (key: string) => `${id}-${key}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <label htmlFor={field("lang")} className="block font-semibold">
            {t("le.editingLang")}
          </label>
          <select
            id={field("lang")}
            className="field w-auto"
            value={p.editLocale}
            onChange={async (e) => {
              if (dirty) await save();
              router.push(`?lang=${e.target.value}`);
            }}
          >
            {locales.map((l) => (
              <option key={l} value={l}>
                {localeLabels[l].native}
              </option>
            ))}
          </select>
          {p.reviewStatus && <p className="text-sm text-muted">{t("le.reviewNote", { status: t(`review.${p.reviewStatus}` as TKey) })}</p>}
        </div>
        <div className="text-sm">
          <p className="font-semibold" aria-live="off">
            {saveState.kind === "saving" ? t("common.saving") : saveState.kind === "saved" && !dirty ? t("le.autosaved", { time: saveState.at ?? "" }) : dirty ? t("le.unsaved") : ""}
          </p>
          <div role="alert">{saveState.kind === "error" && <p className="font-semibold text-danger">⚠ {t("le.saveError")}</p>}</div>
        </div>
      </div>
      <p className="text-sm text-muted">{t("le.autosaveNote")}</p>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div>
            <label htmlFor={field("title")} className="block font-semibold">
              {t("le.lessonTitle")}
            </label>
            <input id={field("title")} className="field" value={d.title} maxLength={200} onChange={(e) => update({ title: e.target.value })} />
          </div>
          <div>
            <label htmlFor={field("objective")} className="block font-semibold">
              {t("le.objective")}
            </label>
            <textarea id={field("objective")} className="field" rows={2} value={d.objective} onChange={(e) => update({ objective: e.target.value })} />
          </div>
          <div>
            <label htmlFor={field("plan")} className="block font-semibold">
              {t("le.plan")}
            </label>
            <textarea id={field("plan")} className="field" rows={3} value={toLines(d.plan)} onChange={(e) => update({ plan: fromLines(e.target.value) })} />
          </div>

          <fieldset className="space-y-3">
            <legend className="text-lg font-bold">{t("le.sections")}</legend>
            {d.sections.map((s, i) => (
              <div key={i} className="card space-y-2 p-3">
                <h3 className="font-semibold">{t("le.section", { n: i + 1 })}</h3>
                <label htmlFor={field(`h${i}`)} className="block text-sm font-semibold">
                  {t("le.heading")}
                </label>
                <input id={field(`h${i}`)} className="field" value={s.heading} onChange={(e) => update({ sections: d.sections.map((x, j) => (j === i ? { ...x, heading: e.target.value } : x)) })} />
                <label htmlFor={field(`t${i}`)} className="block text-sm font-semibold">
                  {t("le.text")}
                </label>
                <textarea id={field(`t${i}`)} className="field" rows={5} value={s.text} onChange={(e) => update({ sections: d.sections.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) })} />
                {d.sections.length > 1 && (
                  <button type="button" className="btn btn-sm btn-danger" onClick={() => update({ sections: d.sections.filter((_, j) => j !== i) })}>
                    <Trash2 aria-hidden="true" size={16} /> {t("le.removeSection")} {i + 1}
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              className="btn btn-sm btn-secondary"
              onClick={() => {
                update({ sections: [...d.sections, { heading: "", text: "" }] });
                requestAnimationFrame(() => document.getElementById(field(`h${d.sections.length}`))?.focus());
              }}
            >
              <Plus aria-hidden="true" size={16} /> {t("le.addSection")}
            </button>
          </fieldset>

          <div>
            <label htmlFor={field("steps")} className="block font-semibold">
              {t("le.steps")}
            </label>
            <textarea id={field("steps")} className="field" rows={5} value={toLines(d.steps)} onChange={(e) => update({ steps: fromLines(e.target.value) })} />
          </div>
          <div>
            <label htmlFor={field("example")} className="block font-semibold">
              {t("le.example")}
            </label>
            <textarea id={field("example")} className="field" rows={3} value={d.example} onChange={(e) => update({ example: e.target.value })} />
          </div>

          <fieldset className="space-y-3">
            <legend className="font-bold">{t("le.figures")}</legend>
            {d.figures.map((f, i) => (
              <div key={i} className="card space-y-2 p-3">
                <label htmlFor={field(`ft${i}`)} className="block text-sm font-semibold">
                  {t("le.figureTitle")}
                </label>
                <input id={field(`ft${i}`)} className="field" value={f.title} onChange={(e) => update({ figures: d.figures.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) })} />
                <label htmlFor={field(`fd${i}`)} className="block text-sm font-semibold">
                  {t("le.figureDesc")}
                </label>
                <textarea id={field(`fd${i}`)} className="field" rows={3} value={f.description} onChange={(e) => update({ figures: d.figures.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)) })} />
                <button type="button" className="btn btn-sm btn-danger" onClick={() => update({ figures: d.figures.filter((_, j) => j !== i) })}>
                  <Trash2 aria-hidden="true" size={16} /> {t("le.removeFigure")}
                </button>
              </div>
            ))}
            <button type="button" className="btn btn-sm btn-secondary" onClick={() => update({ figures: [...d.figures, { title: "", description: "" }] })}>
              <Plus aria-hidden="true" size={16} /> {t("le.addFigure")}
            </button>
          </fieldset>

          <div>
            <label htmlFor={field("gloss")} className="block font-semibold">
              {t("le.glossary")}
            </label>
            <textarea
              id={field("gloss")}
              className="field"
              rows={4}
              value={glossText}
              onChange={(e) => {
                setGlossText(e.target.value);
                markDirty();
              }}
            />
          </div>
          <div>
            <label htmlFor={field("min")} className="block font-semibold">
              {t("le.minutes")}
            </label>
            <input
              id={field("min")}
              type="number"
              min={1}
              max={240}
              className="field w-32"
              value={minutes}
              onChange={(e) => {
                setMinutes(Math.max(1, Math.min(240, Number(e.target.value) || 1)));
                markDirty();
              }}
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={saveState.kind === "saving"}>
            {saveState.kind === "saving" ? t("common.saving") : t("common.save")}
          </button>
        </form>

        <aside className="space-y-4" aria-label={t("le.checkTitle")}>
          <section aria-labelledby={field("check")} className="card p-4">
            <h2 id={field("check")} className="font-bold">
              {t("le.checkTitle")}
            </h2>
            {issues.length === 0 ? (
              <p className="mt-1 text-success">✓ {t("le.checkOk")}</p>
            ) : (
              <ul className="mt-1 space-y-1">
                {issues.map((i) => (
                  <li key={i.key} className={i.level === "blocker" ? "text-danger" : "text-warning"}>
                    <span className="font-semibold">{i.level === "blocker" ? t("le.check.blocker") : t("le.check.warning")}:</span> {t(`le.check.${i.key}` as TKey)}
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-3">
              {dirty ? (
                <p className="text-sm text-muted">{t("le.unsaved")}</p>
              ) : (
                <StatusButton kind="lesson" id={p.lessonId} status={p.status} />
              )}
            </div>
          </section>

          <section aria-labelledby={field("ai")} className="card space-y-2 p-4">
            <h2 id={field("ai")} className="font-bold">
              <Sparkles aria-hidden="true" size={16} className="mr-1 inline" />
              {t("le.ai")}
            </h2>
            <p className="text-sm text-muted">{t("le.aiIntro")}</p>
            {!p.aiAvailable ? (
              <p className="text-sm font-semibold">{t("tutor.unavailable")}</p>
            ) : (
              <>
                <label htmlFor={field("ait")} className="block text-sm font-semibold">
                  {t("le.aiTopic")}
                </label>
                <input id={field("ait")} className="field" value={ai.topic} onChange={(e) => setAi({ ...ai, topic: e.target.value })} />
                <label htmlFor={field("aig")} className="block text-sm font-semibold">
                  {t("le.aiGrade")}
                </label>
                <select id={field("aig")} className="field" value={ai.grade} onChange={(e) => setAi({ ...ai, grade: e.target.value })}>
                  {[5, 6, 7, 8, 9, 10, 11].map((g) => (
                    <option key={g}>{g}</option>
                  ))}
                </select>
                <label htmlFor={field("aiv")} className="block text-sm font-semibold">
                  {t("le.aiVariant")}
                </label>
                <select id={field("aiv")} className="field" value={ai.variant} onChange={(e) => setAi({ ...ai, variant: e.target.value })}>
                  {(["standard", "steps", "example", "deeper"] as const).map((v) => (
                    <option key={v} value={v}>
                      {t(`le.aiVariant.${v}`)}
                    </option>
                  ))}
                </select>
                <button type="button" className="btn btn-secondary w-full" onClick={generate} disabled={aiBusy || ai.topic.trim().length < 2}>
                  {aiBusy ? t("le.aiGenerating") : t("le.aiGenerate")}
                </button>
              </>
            )}
            <div role="status" className="text-sm font-semibold">
              {aiBusy ? t("le.aiGenerating") : aiErr ? `⚠ ${t("le.aiFailed")}` : aiMsg}
            </div>
          </section>
        </aside>
      </div>

      {suggestion && (
        <section aria-labelledby={field("sugg")} className="card space-y-3 border-accent p-4">
          <h2 id={field("sugg")} tabIndex={-1} className="text-lg font-bold" ref={suggRef}>
            {t("le.aiSuggestion")}
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <h3 className="font-semibold text-muted">{t("le.current")}</h3>
              <DraftPreview d={d} />
            </div>
            <div>
              <h3 className="font-semibold text-accent">{t("le.aiSuggestion")}</h3>
              <DraftPreview d={suggestion} />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" onClick={insert}>
              {t("le.aiInsert")}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setSuggestion(null)}>
              {t("le.aiDiscard")}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}

function DraftPreview({ d }: { d: LessonDraft }) {
  return (
    <div className="space-y-2 rounded-xl border border-border p-3 text-sm">
      <p className="font-bold">{d.title}</p>
      <p>{d.objective}</p>
      {d.sections.map((s, i) => (
        <div key={i}>
          <p className="font-semibold">{s.heading}</p>
          <p className="whitespace-pre-wrap">{s.text}</p>
        </div>
      ))}
      {d.steps.length > 0 && (
        <ol className="list-decimal pl-5">
          {d.steps.filter(Boolean).map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ol>
      )}
      {d.example && <p className="italic">{d.example}</p>}
    </div>
  );
}
