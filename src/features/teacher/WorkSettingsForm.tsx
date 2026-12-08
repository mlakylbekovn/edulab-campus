"use client";
import { useActionState } from "react";
import { saveWorkSettingsAction } from "@/app/actions/teacher";
import { FormStatus } from "@/components/forms/FormStatus";
import { useT } from "@/lib/i18n/client";

export function WorkSettingsForm(p: { maxSessionsPerDay: number; breakMinutes: number; formats: string[]; subjects: string[]; experience: string }) {
  const { t } = useT();
  const [state, action, pending] = useActionState(saveWorkSettingsAction, null);
  return (
    <form action={action} className="card space-y-3 p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="ws-max" className="block font-semibold">
            {t("sch.maxPerDay")}
          </label>
          <input id="ws-max" name="maxSessionsPerDay" type="number" min={0} max={12} defaultValue={p.maxSessionsPerDay} className="field" />
        </div>
        <div>
          <label htmlFor="ws-break" className="block font-semibold">
            {t("sch.break")}
          </label>
          <input id="ws-break" name="breakMinutes" type="number" min={0} max={240} defaultValue={p.breakMinutes} className="field" />
        </div>
      </div>
      <fieldset>
        <legend className="font-semibold">{t("sch.formats")}</legend>
        {(["text", "voice", "async"] as const).map((f) => (
          <label key={f} className="flex min-h-11 items-center gap-3">
            <input type="checkbox" name="formats" value={f} defaultChecked={p.formats.includes(f)} className="h-5 w-5 accent-[var(--accent)]" />
            {t(`profile.communication.${f}`)}
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend className="font-semibold">{t("sch.subjects")}</legend>
        {(["chemistry", "physics", "math", "languages"] as const).map((s) => (
          <label key={s} className="flex min-h-11 items-center gap-3">
            <input type="checkbox" name="subjects" value={s} defaultChecked={p.subjects.includes(s)} className="h-5 w-5 accent-[var(--accent)]" />
            {t(`subject.${s}`)}
          </label>
        ))}
      </fieldset>
      <div>
        <label htmlFor="ws-exp" className="block font-semibold">
          {t("sch.experience")}
        </label>
        <textarea id="ws-exp" name="experience" rows={3} maxLength={2000} defaultValue={p.experience} className="field" />
      </div>
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {t("common.save")}
      </button>
      <FormStatus state={state} okText="sch.saved" />
    </form>
  );
}
