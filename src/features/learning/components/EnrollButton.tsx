"use client";
import { CheckCircle2 } from "lucide-react";
import { useActionState } from "react";
import { enrollFormAction } from "@/app/actions/learning";
import { useT } from "@/lib/i18n/client";

/** A real form: enrolling works even before the page's JavaScript has loaded. */
export function EnrollButton({ courseId, enrolled }: { courseId: string; enrolled: boolean }) {
  const { t } = useT();
  const [state, action, pending] = useActionState(enrollFormAction, null);
  if (enrolled && !state) return (
      <span className="inline-flex min-h-10 items-center gap-1.5 font-semibold text-success">
        <CheckCircle2 aria-hidden="true" size={18} />
        {t("catalog.enrolled")}
      </span>
    );
  return (
    <form action={action}>
      <input type="hidden" name="courseId" value={courseId} />
      {!state?.ok && (
        <button type="submit" className="btn btn-primary btn-sm" disabled={pending}>
          {pending ? t("common.saving") : t("catalog.enroll")}
        </button>
      )}
      <p role="status" className={`mt-1 text-sm ${state && !state.ok ? "text-danger" : "text-success"}`}>
        {state ? (state.ok ? (state.points > 0 ? t("catalog.enrollPoints", { n: state.points }) : t("catalog.enrolled")) : t("common.error")) : ""}
      </p>
    </form>
  );
}
