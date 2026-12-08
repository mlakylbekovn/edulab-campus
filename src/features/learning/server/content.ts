import "server-only";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { Locale } from "@/lib/i18n/config";

type Tr<T> = T & { locale: Locale; isFallback: boolean };

/** Picks the requested locale, otherwise the source locale, otherwise any. Marks fallbacks so the UI can label them. */
export function pickTranslation<T extends { locale: Locale }>(rows: T[], locale: Locale, source: Locale = "kk"): Tr<T> | null {
  const exact = rows.find((r) => r.locale === locale);
  if (exact) return { ...exact, isFallback: false };
  const fb = rows.find((r) => r.locale === source) ?? rows[0];
  return fb ? { ...fb, isFallback: true } : null;
}

export type CatalogFilters = { q?: string; subject?: string; text?: boolean; lab?: boolean; offline?: boolean };

export async function getCatalog(locale: Locale, userId: string, f: CatalogFilters = {}) {
  const conds = [eq(schema.courses.status, "published")];
  if (f.subject && ["chemistry", "physics", "math", "languages"].includes(f.subject)) {
    conds.push(eq(schema.courses.subject, f.subject as "chemistry"));
  }
  if (f.text) conds.push(eq(schema.courses.hasTextVersion, true));
  if (f.lab) conds.push(eq(schema.courses.hasAccessibleLab, true));
  if (f.offline) conds.push(eq(schema.courses.offlineAvailable, true));

  const courses = await db
    .select({
      id: schema.courses.id,
      slug: schema.courses.slug,
      subject: schema.courses.subject,
      level: schema.courses.level,
      gradeFrom: schema.courses.gradeFrom,
      gradeTo: schema.courses.gradeTo,
      sourceLocale: schema.courses.sourceLocale,
      hasTextVersion: schema.courses.hasTextVersion,
      hasAccessibleLab: schema.courses.hasAccessibleLab,
      offlineAvailable: schema.courses.offlineAvailable,
      isDemo: schema.courses.isDemo,
      ownerName: schema.user.name,
      learners: sql<number>`(select count(*)::int from ${schema.enrollments} e where e.course_id = ${schema.courses.id} and e.status = 'active')`,
      lessonCount: sql<number>`(select count(*)::int from ${schema.lessons} l where l.course_id = ${schema.courses.id} and l.status = 'published')`,
      enrolled: sql<boolean>`exists(select 1 from ${schema.enrollments} e where e.course_id = ${schema.courses.id} and e.user_id = ${userId} and e.status = 'active')`,
    })
    .from(schema.courses)
    .innerJoin(schema.user, eq(schema.user.id, schema.courses.ownerId))
    .where(and(...conds))
    .orderBy(asc(schema.courses.createdAt));

  if (!courses.length) return [];
  const trs = await db
    .select()
    .from(schema.courseTranslations)
    .where(inArray(schema.courseTranslations.courseId, courses.map((c) => c.id)));

  const q = f.q?.trim().toLocaleLowerCase();
  return courses
    .map((c) => ({ ...c, tr: pickTranslation(trs.filter((t) => t.courseId === c.id), locale, c.sourceLocale)! }))
    .filter((c) => c.tr && (!q || c.tr.title.toLocaleLowerCase().includes(q) || c.tr.description.toLocaleLowerCase().includes(q)));
}

export async function getCourseBySlug(locale: Locale, slug: string, userId: string) {
  const [course] = await db
    .select({ course: schema.courses, ownerName: schema.user.name })
    .from(schema.courses)
    .innerJoin(schema.user, eq(schema.user.id, schema.courses.ownerId))
    .where(eq(schema.courses.slug, slug))
    .limit(1);
  if (!course) return null;
  const c = course.course;
  const [trs, lessons, enrollment, learners] = await Promise.all([
    db.select().from(schema.courseTranslations).where(eq(schema.courseTranslations.courseId, c.id)),
    db.select().from(schema.lessons).where(eq(schema.lessons.courseId, c.id)).orderBy(asc(schema.lessons.position)),
    db
      .select()
      .from(schema.enrollments)
      .where(and(eq(schema.enrollments.courseId, c.id), eq(schema.enrollments.userId, userId)))
      .limit(1),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.enrollments)
      .where(and(eq(schema.enrollments.courseId, c.id), eq(schema.enrollments.status, "active"))),
  ]);
  const lessonIds = lessons.map((l) => l.id);
  const [ltrs, progress] = lessonIds.length
    ? await Promise.all([
        db
          .select({
            lessonId: schema.lessonTranslations.lessonId,
            locale: schema.lessonTranslations.locale,
            title: schema.lessonTranslations.title,
            objective: schema.lessonTranslations.objective,
          })
          .from(schema.lessonTranslations)
          .where(inArray(schema.lessonTranslations.lessonId, lessonIds)),
        db
          .select()
          .from(schema.lessonProgress)
          .where(and(eq(schema.lessonProgress.userId, userId), inArray(schema.lessonProgress.lessonId, lessonIds))),
      ])
    : [[], []];

  return {
    course: c,
    ownerName: course.ownerName,
    tr: pickTranslation(trs, locale, c.sourceLocale),
    enrolled: enrollment[0]?.status === "active",
    learners: learners[0]?.n ?? 0,
    lessons: lessons.map((l) => ({
      ...l,
      tr: pickTranslation(ltrs.filter((t) => t.lessonId === l.id), locale, c.sourceLocale),
      progress: progress.find((p) => p.lessonId === l.id) ?? null,
    })),
  };
}

export async function getLessonFull(locale: Locale, lessonId: string) {
  const [row] = await db
    .select({ lesson: schema.lessons, course: schema.courses })
    .from(schema.lessons)
    .innerJoin(schema.courses, eq(schema.courses.id, schema.lessons.courseId))
    .where(eq(schema.lessons.id, lessonId))
    .limit(1);
  if (!row) return null;
  const [trs, siblings, courseTrs] = await Promise.all([
    db.select().from(schema.lessonTranslations).where(eq(schema.lessonTranslations.lessonId, lessonId)),
    db
      .select({ id: schema.lessons.id, position: schema.lessons.position, status: schema.lessons.status })
      .from(schema.lessons)
      .where(eq(schema.lessons.courseId, row.course.id))
      .orderBy(asc(schema.lessons.position)),
    db.select().from(schema.courseTranslations).where(eq(schema.courseTranslations.courseId, row.course.id)),
  ]);
  const published = siblings.filter((s) => s.status === "published");
  const idx = published.findIndex((s) => s.id === lessonId);
  return {
    lesson: row.lesson,
    course: row.course,
    courseTr: pickTranslation(courseTrs, locale, row.course.sourceLocale),
    tr: pickTranslation(trs, locale, row.course.sourceLocale),
    nextLessonId: idx >= 0 ? (published[idx + 1]?.id ?? null) : null,
  };
}

/** Plain-text rendering of a lesson for the AI context and for read-aloud. */
export function lessonToPlainText(tr: {
  title: string;
  objective: string;
  sections: { heading: string; text: string }[];
  example: string;
  figures: { title: string; description: string }[];
  glossary: { term: string; definition: string }[];
}) {
  const parts = [`# ${tr.title}`, tr.objective];
  tr.sections.forEach((s, i) => parts.push(`## [${i + 1}] ${s.heading}\n${s.text}`));
  if (tr.example) parts.push(`## Example\n${tr.example}`);
  tr.figures.forEach((f) => parts.push(`## Figure: ${f.title}\n${f.description}`));
  if (tr.glossary.length) parts.push(`## Glossary\n${tr.glossary.map((g) => `${g.term}: ${g.definition}`).join("\n")}`);
  return parts.join("\n\n");
}
