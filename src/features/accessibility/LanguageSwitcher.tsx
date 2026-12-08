"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setLocaleAction } from "@/app/actions/locale";
import { locales, localeLabels, type Locale } from "@/lib/i18n/config";
import { useT } from "@/lib/i18n/client";

/**
 * ҚАЗ / ENG / РУС. Refreshes server-rendered content without a full reload,
 * so client state such as an unsent draft is preserved.
 */
export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const { locale, t } = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const order: Locale[] = ["kk", "en", "ru"];

  function choose(l: Locale) {
    if (l === locale) return;
    start(async () => {
      await setLocaleAction(l);
      document.documentElement.lang = l;
      router.refresh();
    });
  }

  return (
    <div role="group" aria-label={t("common.language")} className={`flex flex-wrap gap-1 ${className}`} aria-busy={pending}>
      {order.filter((l) => locales.includes(l)).map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          onClick={() => choose(l)}
          aria-pressed={l === locale}
          title={localeLabels[l].native}
          className={`btn btn-sm ${l === locale ? "btn-primary" : "btn-ghost"}`}
        >
          <span aria-hidden="true">{localeLabels[l].short}</span>
          <span className="sr-only">{localeLabels[l].native}</span>
        </button>
      ))}
    </div>
  );
}
