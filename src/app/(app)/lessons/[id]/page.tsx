import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { Suspense } from "react";
import { z } from "zod";
import { LessonView } from "@/features/learning/components/LessonView";
import { getLessonFull } from "@/features/learning/server/content";
import { isAiConfigured } from "@/lib/ai/provider";
import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { getT } from "@/lib/i18n/server";
import { canReadLesson } from "@/lib/permissions";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ assignment?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return {};
  const { locale } = await getT();
  const l = await getLessonFull(locale, id);
  return { title: l?.tr?.title };
}

export default async function LessonPage({ params, searchParams }: Props) {
  const user = await requireUser();
  const { t, locale } = await getT();
  const { id } = await params;
  const { assignment } = await searchParams;
  if (!z.uuid().safeParse(id).success) notFound();

  const access = await canReadLesson(user, id);
  if (!access.ok) {
    if (access.reason === "not_found") notFound();
    const [c] = await db.select({ slug: schema.courses.slug }).from(schema.courses).where(eq(schema.courses.id, access.courseId!)).limit(1);
    return (
      <div className="card p-5">
        <p>{t("course.enrollFirst")}</p>
        {c && (
          <Link href={`/courses/${c.slug}`} className="btn btn-primary mt-3">
            {t("catalog.open")}
          </Link>
        )}
      </div>
    );
  }

  const l = await getLessonFull(locale, id);
  if (!l?.tr) notFound();
  const [[progress], [prefs]] = await Promise.all([
    db
      .select()
      .from(schema.lessonProgress)
      .where(and(eq(schema.lessonProgress.userId, user.id), eq(schema.lessonProgress.lessonId, id)))
      .limit(1),
    db.select().from(schema.accessibilityPreferences).where(eq(schema.accessibilityPreferences.userId, user.id)).limit(1),
  ]);
  const prefersSteps = (prefs?.prefs as { stepByStep?: boolean } | undefined)?.stepByStep === true;
  const assignmentId = assignment && z.uuid().safeParse(assignment).success ? assignment : null;

  return (
    <Suspense>
      <LessonView
        data={{
          id,
          courseSlug: l.course.slug,
          courseTitle: l.courseTr?.title ?? l.course.slug,
          contentLocale: l.tr.locale,
          isFallback: l.tr.isFallback,
          title: l.tr.title,
          objective: l.tr.objective,
          plan: l.tr.plan,
          sections: l.tr.sections,
          steps: l.tr.steps.length ? l.tr.steps : l.tr.sections.map((s) => `${s.heading}. ${s.text}`),
          example: l.tr.example,
          figures: l.tr.figures,
          glossary: l.tr.glossary,
          labKey: l.lesson.labKey,
          nextLessonId: l.nextLessonId,
          completed: !!progress?.completedAt,
          mastered: !!progress?.masteredAt,
          lastStep: progress?.lastStep ?? 0,
          viewMode: progress ? (progress.viewMode === "steps" ? "steps" : "text") : prefersSteps ? "steps" : "text",
          assignmentId,
          aiAvailable: isAiConfigured(),
        }}
      />
    </Suspense>
  );
}
