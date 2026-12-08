import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { LessonEditor } from "@/features/teacher/LessonEditor";
import { emptyDraft } from "@/features/teacher/checks";
import { getOwnedLesson } from "@/features/teacher/server";
import { isAiConfigured } from "@/lib/ai/provider";
import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { isLocale } from "@/lib/i18n/config";
import { getT } from "@/lib/i18n/server";

export default async function LessonEditorPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ lang?: string }> }) {
  const user = await requireUser();
  const { t } = await getT();
  const { id } = await params;
  const { lang } = await searchParams;
  if (!z.uuid().safeParse(id).success) notFound();
  const r = await getOwnedLesson(user, id);
  if (!r) notFound();
  const editLocale = isLocale(lang) ? lang : r.course.sourceLocale;
  const [tr] = await db
    .select()
    .from(schema.lessonTranslations)
    .where(and(eq(schema.lessonTranslations.lessonId, id), eq(schema.lessonTranslations.locale, editLocale)))
    .limit(1);
  const initial = tr
    ? { title: tr.title, objective: tr.objective, plan: tr.plan, sections: tr.sections.length ? tr.sections : emptyDraft().sections, steps: tr.steps, example: tr.example, figures: tr.figures, glossary: tr.glossary }
    : emptyDraft();
  return (
    <div className="space-y-4">
      <nav aria-label="breadcrumb" className="text-sm">
        <Link href={`/teacher/courses/${r.course.id}`} className="link">
          {t("tc.lessons")}
        </Link>
      </nav>
      <h1 className="text-2xl font-extrabold">
        {t("le.title")}: {initial.title || "—"}
      </h1>
      <LessonEditor
        key={`${id}-${editLocale}`}
        lessonId={id}
        status={r.lesson.status}
        editLocale={editLocale}
        reviewStatus={tr?.reviewStatus ?? null}
        initial={initial}
        estMinutes={r.lesson.estMinutes}
        aiAvailable={isAiConfigured()}
      />
    </div>
  );
}
