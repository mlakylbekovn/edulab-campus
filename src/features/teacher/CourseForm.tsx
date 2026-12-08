"use client";
import { useActionState } from "react";
import { createCourseAction, updateCourseAction } from "@/app/actions/teacher";
import { FormStatus } from "@/components/forms/FormStatus";
import { useT } from "@/lib/i18n/client";
import { locales, localeLabels } from "@/lib/i18n/config";

type Initial = { title: string; subject: string; level: string; description: string; goals: string[]; prerequisites: string; locale: string };

export function CourseForm({ courseId, initial }: { courseId?: string; initial?: Initial }) {
  const { t, locale } = useT();
  const fn = courseId ? updateCourseAction.bind(null, courseId) : createCourseAction;
  const [state, action, pending] = useActionState(fn, null);
  const v = initial ?? { title: "", subject: "chemistry", level: "standard", description: "", goals: [], prerequisites: "", locale };
  const id = courseId ?? "new";
  return (
    <form action={action} className="space-y-3">
      <div>
        <label htmlFor={`${id}-title`} className="block font-semibold">
          {t("tc.title")}
        </label>
        <input id={`${id}-title`} name="title" required minLength={2} maxLength={150} defaultValue={v.title} className="field" />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor={`${id}-subject`} className="block font-semibold">
            {t("tc.subject")}
          </label>
          <select id={`${id}-subject`} name="subject" defaultValue={v.subject} className="field">
            {(["chemistry", "physics", "math", "languages"] as const).map((s) => (
              <option key={s} value={s}>
                {t(`subject.${s}`)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-level`} className="block font-semibold">
            {t("tc.level")}
          </label>
          <select id={`${id}-level`} name="level" defaultValue={v.level} className="field">
            <option value="standard">{t("level.standard")}</option>
            <option value="advanced">{t("level.advanced")}</option>
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-locale`} className="block font-semibold">
            {t("tc.contentLang")}
          </label>
          <select id={`${id}-locale`} name="locale" defaultValue={v.locale} className="field">
            {locales.map((l) => (
              <option key={l} value={l}>
                {localeLabels[l].native}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor={`${id}-desc`} className="block font-semibold">
          {t("tc.description")}
        </label>
        <textarea id={`${id}-desc`} name="description" rows={3} maxLength={2000} defaultValue={v.description} className="field" />
      </div>
      <div>
        <label htmlFor={`${id}-goals`} className="block font-semibold">
          {t("tc.goals")}
        </label>
        <textarea id={`${id}-goals`} name="goals" rows={3} defaultValue={v.goals.join("\n")} className="field" />
      </div>
      <div>
        <label htmlFor={`${id}-pre`} className="block font-semibold">
          {t("tc.prereq")}
        </label>
        <input id={`${id}-pre`} name="prerequisites" maxLength={1000} defaultValue={v.prerequisites} className="field" />
      </div>
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? t("common.saving") : courseId ? t("tc.saveCourse") : t("tc.create")}
      </button>
      <FormStatus state={state} okText="common.saved" />
    </form>
  );
}
