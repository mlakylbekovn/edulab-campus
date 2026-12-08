"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setCourseStatusAction, setLessonStatusAction } from "@/app/actions/teacher";
import { useT } from "@/lib/i18n/client";
import type { TKey } from "@/lib/i18n/translate";

export function StatusButton({ kind, id, status }: { kind: "course" | "lesson"; id: string; status: string }) {
  const { t } = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const publish = status !== "published";
  return (
    <div>
      <button
        type="button"
        className={`btn ${publish ? "btn-primary" : "btn-secondary"}`}
        disabled={pending}
        onClick={() =>
          start(async () => {
            const fn = kind === "course" ? setCourseStatusAction : setLessonStatusAction;
            const r = await fn(id, publish ? "published" : "draft");
            if (r.ok) {
              setMsg({ text: publish ? t("tc.published") : t("tc.status.draft"), ok: true });
              router.refresh();
            } else if (r.error === "blocked") {
              setMsg({
                text: kind === "course" ? t("tc.needPublishedLesson") : (r.issues ?? []).map((k) => t(`le.check.${k}` as TKey)).join(". "),
                ok: false,
              });
            } else setMsg({ text: t("common.notSaved"), ok: false });
          })
        }
      >
        {publish ? (kind === "course" ? t("tc.publish") : t("le.publish")) : kind === "course" ? t("tc.unpublish") : t("le.unpublish")}
      </button>
      <p role="status" className={`mt-1 font-semibold ${msg?.ok === false ? "text-danger" : "text-success"}`}>
        {msg ? (msg.ok ? msg.text : `⚠ ${msg.text}`) : ""}
      </p>
    </div>
  );
}
