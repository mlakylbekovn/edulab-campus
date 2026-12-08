"use client";
import { useActionState, useState } from "react";
import { submitTextAnswerAction } from "@/app/actions/classes";
import { useT } from "@/lib/i18n/client";
import type { MyAssignment } from "./learner";

export function AssignmentPanel({ a }: { a: MyAssignment }) {
  const { t } = useT();
  const [text, setText] = useState(a.submission?.text ?? "");
  const [offline, setOffline] = useState(false);
  const [state, action, pending] = useActionState(submitTextAnswerAction.bind(null, a.id), null);
  const id = `as-${a.id}`;
  return (
    <section aria-labelledby={`${id}-h`} className="card space-y-3 border-accent p-4">
      <h2 id={`${id}-h`} className="text-lg font-bold">
        {t("as.title", { title: a.title })}
      </h2>
      <p className="text-sm text-muted">{t("as.from", { teacher: a.teacher, className: a.className })}</p>
      {a.instructions && <p className="whitespace-pre-wrap">{a.instructions}</p>}
      {a.format === "quiz" && <p className="font-semibold">{t("as.quizHint")}</p>}
      {a.format !== "quiz" && (
        <form
          action={(fd) => {
            if (!navigator.onLine) {
              setOffline(true);
              return;
            }
            setOffline(false);
            return action(fd);
          }}
          className="space-y-2"
        >
          {a.format === "any" && <p className="text-sm">{t("as.quizHint")}</p>}
          <label htmlFor={id} className="block font-semibold">
            {t("as.answer")}
          </label>
          <textarea id={id} name="text" rows={5} maxLength={10000} value={text} onChange={(e) => setText(e.target.value)} className="field" />
          <button type="submit" className="btn btn-primary" disabled={pending || !text.trim()}>
            {t("as.submit")}
          </button>
          <p role="status" className={`font-semibold ${offline || (state && !state.ok) ? "text-danger" : "text-success"}`}>
            {offline ? `⚠ ${t("as.offline")}` : state ? (state.ok ? t("as.submitted") : `⚠ ${t("common.notSaved")}`) : a.submission ? t("as.submitted") : ""}
          </p>
        </form>
      )}
      <div>
        <h3 className="font-bold">{t("as.feedback")}</h3>
        {a.feedback.length === 0 ? (
          <p className="text-muted">{t("as.noFeedback")}</p>
        ) : (
          <ul className="list-disc pl-5">
            {a.feedback.map((f, i) => (
              <li key={i} className="whitespace-pre-wrap">
                {f}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
