"use client";
import { Settings2 } from "lucide-react";
import { useId, useRef, useState } from "react";
import { defaultDisplay, DISPLAY_COOKIE, displayAttributes, type DisplayPrefs } from "@/lib/display";
import { useT } from "@/lib/i18n/client";
import type { TKey } from "@/lib/i18n/translate";

function apply(p: DisplayPrefs) {
  const el = document.documentElement;
  for (const [k, v] of Object.entries(displayAttributes(p))) el.setAttribute(k, v);
  document.cookie = `${DISPLAY_COOKIE}=${encodeURIComponent(JSON.stringify(p))}; path=/; max-age=31536000; samesite=lax`;
  window.dispatchEvent(new CustomEvent("edulab:display", { detail: p }));
}

export function DisplaySettings({ initial }: { initial: DisplayPrefs }) {
  const { t } = useT();
  const [prefs, setPrefs] = useState(initial);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  function update(patch: Partial<DisplayPrefs>) {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    apply(next);
  }

  function close() {
    dialogRef.current?.close();
  }

  const radio = <K extends "textSize" | "spacing" | "theme">(
    key: K,
    legend: TKey,
    options: { value: DisplayPrefs[K]; label: string }[],
  ) => (
    <fieldset className="mb-4">
      <legend className="mb-2 font-bold">{t(legend)}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o.value} className="btn btn-sm btn-secondary has-[:checked]:border-[var(--accent)] has-[:checked]:bg-[var(--surface)]">
            <input
              type="radio"
              name={key}
              value={o.value}
              checked={prefs[key] === o.value}
              onChange={() => update({ [key]: o.value } as Partial<DisplayPrefs>)}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );

  const toggle = (key: "calm" | "reduceMotion" | "readingFont", label: TKey, hint?: TKey) => (
    <div className="mb-3">
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          checked={prefs[key]}
          onChange={(e) => update({ [key]: e.target.checked } as Partial<DisplayPrefs>)}
          className="h-5 w-5 accent-[var(--accent)]"
          aria-describedby={hint ? `${key}-hint` : undefined}
        />
        <span className="font-semibold">{t(label)}</span>
      </label>
      {hint && (
        <p id={`${key}-hint`} className="ml-8 text-sm text-muted">
          {t(hint)}
        </p>
      )}
    </div>
  );

  return (
    <>
      <button
        ref={openerRef}
        type="button"
        className="btn btn-sm btn-ghost max-sm:px-2"
        onClick={() => dialogRef.current?.showModal()}
        aria-haspopup="dialog"
      >
        <Settings2 aria-hidden="true" size={18} />
        <span className="max-md:sr-only">{t("display.open")}</span>
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        className="card m-auto max-h-[90dvh] w-[min(36rem,calc(100vw-1rem))] overflow-y-auto p-5 text-text backdrop:bg-black/70"
        onClose={() => openerRef.current?.focus()}
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 id={titleId} className="text-xl font-extrabold">
            {t("display.title")}
          </h2>
          <button type="button" className="btn btn-sm btn-ghost" onClick={close}>
            {t("common.close")}
          </button>
        </div>
        <p className="mb-4 text-muted">{t("display.intro")}</p>
        {radio("textSize", "display.textSize", [
          { value: "100", label: "100%" },
          { value: "125", label: "125%" },
          { value: "150", label: "150%" },
          { value: "200", label: "200%" },
        ])}
        {radio("spacing", "display.lineSpacing", [
          { value: "normal", label: t("display.spacing.normal") },
          { value: "relaxed", label: t("display.spacing.relaxed") },
          { value: "loose", label: t("display.spacing.loose") },
        ])}
        {radio("theme", "display.theme", [
          { value: "dark", label: t("display.theme.dark") },
          { value: "light", label: t("display.theme.light") },
          { value: "contrast", label: t("display.theme.contrast") },
        ])}
        {toggle("calm", "display.calm", "display.calmHint")}
        {toggle("reduceMotion", "display.reduceMotion")}
        {toggle("readingFont", "display.readingFont")}
        <p className="my-4 rounded-xl border border-border p-3">{t("display.preview")}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-secondary" onClick={() => update(defaultDisplay)}>
            {t("display.reset")}
          </button>
          <button type="button" className="btn btn-primary" onClick={close}>
            {t("common.close")}
          </button>
        </div>
      </dialog>
    </>
  );
}
