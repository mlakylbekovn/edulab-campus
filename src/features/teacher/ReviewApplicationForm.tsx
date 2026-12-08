"use client";
import { useActionState } from "react";
import { reviewTeacherAction } from "@/app/actions/admin";
import { FormStatus } from "@/components/forms/FormStatus";
import { useT } from "@/lib/i18n/client";

export function ReviewApplicationForm({ userId }: { userId: string }) {
  const { t } = useT();
  const [sa, approve, p1] = useActionState(reviewTeacherAction.bind(null, userId, "approved"), null);
  const [sr, reject, p2] = useActionState(reviewTeacherAction.bind(null, userId, "rejected"), null);
  const id = `note-${userId}`;
  const done = (sa?.ok && sa) || (sr?.ok && sr) || null;
  if (done)
    return (
      <p role="status" className="font-semibold text-success">
        {t("adm.done")}: {done.decision === "approved" ? t("adm.approve") : t("adm.reject")}
      </p>
    );
  return (
    <form className="space-y-2">
      <label htmlFor={id} className="block text-sm font-semibold">
        {t("adm.note")}
      </label>
      <input id={id} name="note" maxLength={1000} className="field" />
      <div className="flex flex-wrap gap-2">
        <button type="submit" formAction={approve} className="btn btn-primary btn-sm" disabled={p1 || p2}>
          {t("adm.approve")}
        </button>
        <button type="submit" formAction={reject} className="btn btn-danger btn-sm" disabled={p1 || p2}>
          {t("adm.reject")}
        </button>
      </div>
      <FormStatus state={sa ?? sr} okText="adm.done" />
    </form>
  );
}
