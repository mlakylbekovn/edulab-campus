"use client";
import { useId, useRef } from "react";

/** WAI-ARIA tabs with automatic activation, arrow keys, Home and End. Panels stay mounted so drafts survive tab switches. */
export function Tabs({
  label,
  tabs,
  active,
  onChange,
}: {
  label: string;
  tabs: { id: string; label: string; panel: React.ReactNode }[];
  active: string;
  onChange: (id: string) => void;
}) {
  const base = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const idx = Math.max(0, tabs.findIndex((t) => t.id === active));

  function onKeyDown(e: React.KeyboardEvent) {
    let n = idx;
    if (e.key === "ArrowRight") n = (idx + 1) % tabs.length;
    else if (e.key === "ArrowLeft") n = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = tabs.length - 1;
    else return;
    e.preventDefault();
    onChange(tabs[n].id);
    refs.current[n]?.focus();
  }

  return (
    <div>
      <div role="tablist" aria-label={label} className="flex flex-wrap gap-1 border-b border-border" onKeyDown={onKeyDown}>
        {tabs.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            role="tab"
            type="button"
            id={`${base}-tab-${t.id}`}
            aria-selected={i === idx}
            aria-controls={`${base}-panel-${t.id}`}
            tabIndex={i === idx ? 0 : -1}
            onClick={() => onChange(t.id)}
            className={`-mb-px min-h-11 rounded-t-xl border-2 border-b-0 px-4 py-2 font-bold ${
              i === idx ? "border-border bg-surface text-text" : "border-transparent text-muted"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tabs.map((t, i) => (
        <div
          key={t.id}
          role="tabpanel"
          id={`${base}-panel-${t.id}`}
          aria-labelledby={`${base}-tab-${t.id}`}
          hidden={i !== idx}
          tabIndex={0}
          className="pt-4"
        >
          {t.panel}
        </div>
      ))}
    </div>
  );
}
