"use client";
import { useActionState } from "react";
import { createAssignmentAction } from "@/app/actions/classes";
import { FormStatus } from "@/components/forms/FormStatus";
import { useT } from "@/lib/i18n/client";

export function AssignForm({ classId, groups }: { classId: string; groups: { course: string; lessons: { id: string; title: string }[] }[] }) {
  const { t } = useT();
  const [state, action, pending] = useActionState(createAssignmentAction.bind(null, classId), null);
  return (
    <form action={action} className="space-y-3">
      <div>
        <label htmlFor="as-lesson" className="block font-semibold">
          {t("cl.assignLesson")}
        </label>
        <select id="as-lesson" name="lessonId" required className="field" aria-describedby="as-lesson-hint">
          {groups.map((g) => (
            <optgroup key={g.course} label={g.course}>
              {g.lessons.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <p id="as-lesson-hint" className="text-sm text-muted">
          {t("cl.publishedOnly")}
        </p>
      </div>
      <div>
        <label htmlFor="as-title" className="block font-semibold">
          {t("cl.assignTitle")}
        </label>
        <input id="as-title" name="title" required maxLength={200} className="field" />
      </div>
      <div>
        <label htmlFor="as-instr" className="block font-semibold">
          {t("cl.instructions")}
        </label>
        <textarea id="as-instr" name="instructions" rows={3} maxLength={3000} className="field" />
      </div>
      <fieldset>
        <legend className="font-semibold">{t("cl.format")}</legend>
        {(["any", "quiz", "text"] as const).map((f) => (
          <label key={f} className="flex min-h-11 items-center gap-3">
            <input type="radio" name="format" value={f} defaultChecked={f === "any"} className="h-5 w-5 accent-[var(--accent)]" />
            {t(`cl.format.${f}`)}
          </label>
        ))}
      </fieldset>
      <div>
        <label htmlFor="as-due" className="block font-semibold">
          {t("cl.due")}
        </label>
        <input id="as-due" name="dueAt" type="datetime-local" className="field w-auto" />
      </div>
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {t("cl.assign")}
      </button>
      <FormStatus state={state} okText="cl.assigned" />
    </form>
  );
}
