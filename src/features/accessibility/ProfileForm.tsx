"use client";
import { useActionState } from "react";
import { saveProfileAction, type ProfileState } from "@/app/actions/profile";
import { useT } from "@/lib/i18n/client";
import type { TKey } from "@/lib/i18n/translate";
import { SHAREABLE_NEEDS } from "./needs";

type Props = {
  learnerType: "school" | "university";
  grade: number | null;
  level: "standard" | "advanced";
  timeZone: string;
  prefs: Record<string, unknown>;
  share: string[];
};

const TZ = ["Asia/Almaty", "Asia/Aqtobe", "Asia/Oral", "Asia/Qyzylorda", "Asia/Bishkek", "Asia/Tashkent", "Europe/Moscow", "Europe/London", "UTC"];

export function ProfileForm(p: Props) {
  const { t } = useT();
  const [state, action, pending] = useActionState<ProfileState, FormData>(saveProfileAction, { status: "idle" });
  const pref = (k: string) => p.prefs[k] === true;
  const tzs = TZ.includes(p.timeZone) ? TZ : [p.timeZone, ...TZ];

  const check = (name: string, label: TKey) => (
    <label className="flex min-h-11 items-center gap-3">
      <input type="checkbox" name={name} defaultChecked={pref(name)} className="h-5 w-5 accent-[var(--accent)]" />
      {t(label)}
    </label>
  );

  return (
    <form action={action} className="space-y-5">
      <section aria-labelledby="learning-h" id="learning" className="card space-y-3 p-4">
        <h2 id="learning-h" className="text-lg font-bold">
          {t("profile.learning")}
        </h2>
        <fieldset>
          <legend className="font-semibold">{t("profile.learnerType")}</legend>
          {(["school", "university"] as const).map((v) => (
            <label key={v} className="flex min-h-11 items-center gap-3">
              <input type="radio" name="learnerType" value={v} defaultChecked={p.learnerType === v} className="h-5 w-5 accent-[var(--accent)]" />
              {t(`profile.learnerType.${v}`)}
            </label>
          ))}
        </fieldset>
        <div>
          <label htmlFor="grade" className="block font-semibold">
            {t("profile.grade")}
          </label>
          <select id="grade" name="grade" defaultValue={p.grade ?? ""} className="field max-w-40">
            <option value="">—</option>
            {[5, 6, 7, 8, 9, 10, 11].map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>
        <fieldset aria-describedby="level-hint">
          <legend className="font-semibold">{t("profile.level")}</legend>
          {(["standard", "advanced"] as const).map((v) => (
            <label key={v} className="flex min-h-11 items-center gap-3">
              <input type="radio" name="level" value={v} defaultChecked={p.level === v} className="h-5 w-5 accent-[var(--accent)]" />
              {t(`level.${v}`)}
            </label>
          ))}
          <p id="level-hint" className="text-sm text-muted">
            {t("profile.level.hint")}
          </p>
        </fieldset>
        <div>
          <label htmlFor="tz" className="block font-semibold">
            {t("profile.timeZone")}
          </label>
          <select id="tz" name="timeZone" defaultValue={p.timeZone} className="field max-w-72">
            {tzs.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>
        </div>
      </section>

      <section aria-labelledby="delivery" className="card space-y-2 p-4">
        <h2 id="delivery" className="text-lg font-bold">
          {t("profile.delivery")}
        </h2>
        <p className="text-muted">{t("profile.deliveryIntro")}</p>
        {check("stepByStep", "profile.stepByStep")}
        {check("easyReading", "profile.easyReading")}
        {check("captions", "profile.captions")}
        {check("keyboard", "profile.keyboard")}
        {check("audio", "profile.audio")}
        {check("extraTime", "profile.extraTime")}
        {check("calmPace", "profile.calmPace")}
        <fieldset>
          <legend className="font-semibold">{t("profile.communication")}</legend>
          {(["text", "voice", "async"] as const).map((v) => (
            <label key={v} className="flex min-h-11 items-center gap-3">
              <input
                type="radio"
                name="communication"
                value={v}
                defaultChecked={(p.prefs.communication ?? "text") === v}
                className="h-5 w-5 accent-[var(--accent)]"
              />
              {t(`profile.communication.${v}`)}
            </label>
          ))}
        </fieldset>
      </section>

      <section aria-labelledby="share" className="card space-y-2 p-4">
        <h2 id="share" className="text-lg font-bold">
          {t("profile.share")}
        </h2>
        <p className="text-muted">{t("profile.shareIntro")}</p>
        {SHAREABLE_NEEDS.map((n) => (
          <label key={n} className="flex min-h-11 items-center gap-3">
            <input type="checkbox" name="share" value={n} defaultChecked={p.share.includes(n)} className="h-5 w-5 accent-[var(--accent)]" />
            {t(`need.${n}` as TKey)}
          </label>
        ))}
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? t("common.saving") : t("common.save")}
        </button>
        <p role="status" className={state.status === "error" ? "font-semibold text-danger" : "font-semibold text-success"}>
          {state.status === "saved" ? t("profile.saved") : state.status === "error" ? t("common.notSaved") : ""}
        </p>
      </div>
    </form>
  );
}
