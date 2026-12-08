"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { applyTeacherAction } from "@/app/actions/teacher-apply";
import { useT } from "@/lib/i18n/client";

export function ApplyTeacherButton() {
  const { t } = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [done, setDone] = useState(false);
  return (
    <div>
      <button
        type="button"
        className="btn btn-secondary"
        disabled={pending || done}
        onClick={() =>
          start(async () => {
            const r = await applyTeacherAction({});
            if (r.ok) {
              setDone(true);
              router.refresh();
            }
          })
        }
      >
        {t("profile.becomeTeacher")}
      </button>
      <p role="status" className="mt-1 text-sm text-success">
        {done ? t("profile.applied") : ""}
      </p>
    </div>
  );
}
