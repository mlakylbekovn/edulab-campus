import type { Metadata } from "next";
import Link from "next/link";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { TutorChat } from "@/features/tutor/TutorChat";
import { pickTranslation } from "@/features/learning/server/content";
import { isAiConfigured } from "@/lib/ai/provider";
import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { getT } from "@/lib/i18n/server";
import { canReadLesson } from "@/lib/permissions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("tutor.title") };
}

export default async function TutorPage({ searchParams }: { searchParams: Promise<{ lesson?: string }> }) {
  const user = await requireUser();
  const { t, locale } = await getT();
  const { lesson } = await searchParams;
  const lessonId = lesson && z.uuid().safeParse(lesson).success && (await canReadLesson(user, lesson)).ok ? lesson : null;

  // Lessons of enrolled courses, to choose context for the tutor.
  const lessons = await db
    .select({ id: schema.lessons.id, position: schema.lessons.position, courseId: schema.lessons.courseId })
    .from(schema.lessons)
    .innerJoin(schema.enrollments, and(eq(schema.enrollments.courseId, schema.lessons.courseId), eq(schema.enrollments.userId, user.id), eq(schema.enrollments.status, "active")))
    .where(eq(schema.lessons.status, "published"));
  const trs = lessons.length
    ? await db
        .select({ lessonId: schema.lessonTranslations.lessonId, locale: schema.lessonTranslations.locale, title: schema.lessonTranslations.title })
        .from(schema.lessonTranslations)
        .where(inArray(schema.lessonTranslations.lessonId, lessons.map((l) => l.id)))
    : [];

  return (
    <div className="max-w-4xl space-y-4">
      <h1 className="text-3xl font-extrabold">{t("tutor.title")}</h1>
      {lessons.length > 0 && (
        <nav aria-label={t("tutor.chooseLesson")} className="card p-4">
          <p className="mb-2 font-semibold">{t("tutor.chooseLesson")}</p>
          <ul className="flex flex-wrap gap-2">
            {lessons.map((l) => (
              <li key={l.id}>
                <Link href={`/tutor?lesson=${l.id}`} aria-current={lessonId === l.id ? "page" : undefined} className={`btn btn-sm ${lessonId === l.id ? "btn-primary" : "btn-ghost"}`}>
                  {pickTranslation(trs.filter((x) => x.lessonId === l.id), locale)?.title}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <TutorChat key={lessonId ?? "general"} lessonId={lessonId} aiAvailable={isAiConfigured()} titled={false} />
    </div>
  );
}
