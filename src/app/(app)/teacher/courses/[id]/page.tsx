import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { AddLessonForm } from "@/features/teacher/AddLessonForm";
import { CourseForm } from "@/features/teacher/CourseForm";
import { LessonOrderList } from "@/features/teacher/LessonOrderList";
import { StatusButton } from "@/features/teacher/StatusButton";
import { getOwnedCourse } from "@/features/teacher/server";
import { pickTranslation } from "@/features/learning/server/content";
import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { getT } from "@/lib/i18n/server";
import type { TKey } from "@/lib/i18n/translate";

export default async function TeacherCourse({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { t, locale } = await getT();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const course = await getOwnedCourse(user, id);
  if (!course) notFound();
  const [trs, lessons] = await Promise.all([
    db.select().from(schema.courseTranslations).where(eq(schema.courseTranslations.courseId, id)),
    db.select().from(schema.lessons).where(eq(schema.lessons.courseId, id)).orderBy(asc(schema.lessons.position)),
  ]);
  const ltrs = lessons.length
    ? await db.select().from(schema.lessonTranslations).where(inArray(schema.lessonTranslations.lessonId, lessons.map((l) => l.id)))
    : [];
  const tr = trs.find((x) => x.locale === course.sourceLocale) ?? pickTranslation(trs, locale, course.sourceLocale);

  return (
    <div className="space-y-6">
      <nav aria-label="breadcrumb" className="text-sm">
        <Link href="/teacher/courses" className="link">
          {t("tc.myCourses")}
        </Link>
      </nav>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">{tr?.title}</h1>
          <p className="text-muted">{t(`tc.status.${course.status}` as TKey)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <StatusButton kind="course" id={course.id} status={course.status} />
          <Link href={`/courses/${course.slug}`} className="btn btn-ghost">
            {t("tc.viewAsLearner")}
          </Link>
        </div>
      </header>
      <section aria-labelledby="lessons-h" className="space-y-3">
        <h2 id="lessons-h" className="text-xl font-bold">
          {t("tc.lessons")}
        </h2>
        <LessonOrderList
          key={lessons.map((l) => l.id + l.position).join()}
          items={lessons.map((l) => ({
            id: l.id,
            position: l.position,
            status: l.status,
            title: pickTranslation(ltrs.filter((x) => x.lessonId === l.id), course.sourceLocale, course.sourceLocale)?.title ?? "—",
          }))}
        />
        <AddLessonForm courseId={course.id} />
      </section>
      <section aria-labelledby="meta-h" className="card p-4">
        <h2 id="meta-h" className="mb-3 text-lg font-bold">
          {t("tc.edit")}
        </h2>
        <CourseForm
          courseId={course.id}
          initial={{
            title: tr?.title ?? "",
            subject: course.subject,
            level: course.level,
            description: tr?.description ?? "",
            goals: tr?.goals ?? [],
            prerequisites: tr?.prerequisites ?? "",
            locale: course.sourceLocale,
          }}
        />
      </section>
    </div>
  );
}
