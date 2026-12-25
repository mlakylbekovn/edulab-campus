import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq, inArray } from "drizzle-orm";
import { CourseForm } from "@/features/teacher/CourseForm";
import { pickTranslation } from "@/features/learning/server/content";
import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { getT } from "@/lib/i18n/server";
import { subjectKey } from "@/lib/i18n/keys";
import type { TKey } from "@/lib/i18n/translate";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("tc.myCourses") };
}

export default async function TeacherCourses() {
  const user = await requireUser();
  const { t, locale } = await getT();
  const courses = await db.select().from(schema.courses).where(eq(schema.courses.ownerId, user.id)).orderBy(desc(schema.courses.updatedAt));
  const trs = courses.length ? await db.select().from(schema.courseTranslations).where(inArray(schema.courseTranslations.courseId, courses.map((c) => c.id))) : [];
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-extrabold">{t("tc.myCourses")}</h1>
      {courses.length === 0 ? (
        <p className="card p-4">{t("tc.none")}</p>
      ) : (
        <ul className="space-y-2">
          {courses.map((c) => {
            const tr = pickTranslation(trs.filter((x) => x.courseId === c.id), locale, c.sourceLocale);
            return (
              <li key={c.id} className="card flex flex-wrap items-center justify-between gap-2 p-3">
                <div>
                  <p className="font-bold">{tr?.title}</p>
                  <p className="text-sm text-muted">
                    {t(subjectKey(c.subject))} · {t(`tc.status.${c.status}` as TKey)}
                  </p>
                </div>
                <Link href={`/teacher/courses/${c.id}`} className="btn btn-sm btn-secondary">
                  {t("tc.edit")}
                  <span className="sr-only">: {tr?.title}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <section aria-labelledby="new-course-h" id="new-course" className="card p-4">
        <h2 id="new-course-h" className="mb-3 text-lg font-bold">
          {t("teacher.newCourse")}
        </h2>
        <CourseForm />
      </section>
    </div>
  );
}
