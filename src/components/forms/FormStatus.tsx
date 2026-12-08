"use client";
import { useT } from "@/lib/i18n/client";
import type { TKey } from "@/lib/i18n/translate";

/** Visible + polite status for a form result. Errors are text, not colour only. */
export function FormStatus({ state, okText, errorText = "common.notSaved" }: { state: { ok: boolean } | null | undefined; okText: TKey; errorText?: TKey }) {
  const { t } = useT();
  return (
    <p role="status" className={`font-semibold ${state && !state.ok ? "text-danger" : "text-success"}`}>
      {state ? (state.ok ? t(okText) : `⚠ ${t(errorText)}`) : ""}
    </p>
  );
}
