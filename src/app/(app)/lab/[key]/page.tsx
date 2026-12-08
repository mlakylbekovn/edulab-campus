import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { LabShell } from "@/features/lab/LabShell";
import { resolveLabLesson } from "@/features/lab/server";
import { requireUser } from "@/lib/auth/session";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("lab.title") };
}

export default async function LabPage({ params, searchParams }: { params: Promise<{ key: string }>; searchParams: Promise<{ lesson?: string; view?: string }> }) {
  const user = await requireUser();
  const { t } = await getT();
  const { key } = await params;
  if (key !== "atom") notFound();
  const sp = await searchParams;
  const requested = sp.lesson && z.uuid().safeParse(sp.lesson).success ? sp.lesson : null;
  const lessonId = await resolveLabLesson(user, key, requested);
  if (!lessonId)
    return (
      <div className="card space-y-3 p-5">
        <h1 className="text-2xl font-extrabold">{t("lab.title")}</h1>
        <p>{t("campus.missing", { reason: t("campus.labLocked") })}</p>
        <Link href="/courses/chem-basics" className="btn btn-primary">
          {t("catalog.open")}
        </Link>
      </div>
    );
  return <LabShell lessonId={lessonId} initialView={sp.view === "3d" ? "3d" : "2d"} />;
}
