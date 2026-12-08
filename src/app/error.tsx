"use client";
import { useT } from "@/lib/i18n/client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const { t } = useT();
  return (
    <div role="alert" className="mx-auto max-w-md p-6 text-center">
      <h1 className="text-2xl font-bold">{t("common.error")}</h1>
      <button type="button" className="btn btn-primary mt-4" onClick={reset}>
        {t("common.retry")}
      </button>
    </div>
  );
}
