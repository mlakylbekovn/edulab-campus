import type { Metadata } from "next";
import { WorkSettingsForm } from "@/features/teacher/WorkSettingsForm";
import { getTeacherProfile } from "@/features/teacher/server";
import { requireUser } from "@/lib/auth/session";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("sch.title") };
}

export default async function SchedulePage() {
  const user = await requireUser();
  const { t } = await getT();
  const p = await getTeacherProfile(user.id);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold">{t("sch.title")}</h1>
      <p className="prose-read text-muted">{t("sch.intro")}</p>
      <WorkSettingsForm
        maxSessionsPerDay={p?.maxSessionsPerDay ?? 3}
        breakMinutes={p?.breakMinutes ?? 15}
        formats={p?.formats ?? []}
        subjects={p?.subjects ?? []}
        experience={p?.experience ?? ""}
      />
    </div>
  );
}
