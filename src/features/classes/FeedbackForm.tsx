"use client";
import { useActionState, useRef } from "react";
import { sendFeedbackAction } from "@/app/actions/classes";
import { FormStatus } from "@/components/forms/FormStatus";
import { useT } from "@/lib/i18n/client";

/** Written feedback with editable templates (fewer repeated keystrokes, no voice required). */
export function FeedbackForm({ submissionId }: { submissionId: string }) {
  const { t } = useT();
  const [state, action, pending] = useActionState(sendFeedbackAction.bind(null, submissionId), null);
  const ref = useRef<HTMLTextAreaElement>(null);
  const tpl = (text: string) => {
    if (!ref.current) return;
    ref.current.value = ref.current.value ? `${ref.current.value}\n${text}` : text;
    ref.current.focus();
  };
  const id = `fb-${submissionId}`;
  return (
    <form action={action} className="space-y-2">
      <label htmlFor={id} className="block font-semibold">
        {t("rv.feedback")}
      </label>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t("rv.template")}>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => tpl(t("rv.tpl.good"))}>
          {t("rv.template")} 1
        </button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => tpl(t("rv.tpl.review", { section: "…" }))}>
          {t("rv.template")} 2
        </button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => tpl(t("rv.tpl.question"))}>
          {t("rv.template")} 3
        </button>
      </div>
      <textarea id={id} ref={ref} name="text" required rows={3} maxLength={5000} className="field" />
      <button type="submit" className="btn btn-primary btn-sm" disabled={pending}>
        {t("rv.send")}
      </button>
      <FormStatus state={state} okText="rv.sent" />
    </form>
  );
}
