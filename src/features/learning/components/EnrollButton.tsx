"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { enrollAction } from "@/app/actions/learning";
import { useT } from "@/lib/i18n/client";
import { useOnline } from "@/features/offline/OfflineBanner";

export function EnrollButton({ courseId, enrolled }: { courseId: string; enrolled: boolean }) {
  const { t } = useT();
  const router = useRouter();
  const online = useOnline();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState(false);

  if (enrolled) return <span className="btn btn-sm btn-ghost" aria-disabled="true">{t("catalog.enrolled")}</span>;

  return (
    <div>
      <button
        type="button"
        className="btn btn-primary btn-sm"
        disabled={pending || !online}
        onClick={() =>
          start(async () => {
            setError(false);
            const r = await enrollAction(courseId).catch(() => ({ ok: false as const, error: "server" as const }));
            if (r.ok) {
              setMsg(r.points > 0 ? t("catalog.enrollPoints", { n: r.points }) : t("catalog.enrolled"));
              router.refresh();
            } else {
              setError(true);
              setMsg(t("common.error"));
            }
          })
        }
      >
        {pending ? t("common.saving") : t("catalog.enroll")}
      </button>
      <p role="status" className={`mt-1 text-sm ${error ? "text-danger" : "text-success"}`}>
        {msg}
      </p>
    </div>
  );
}
