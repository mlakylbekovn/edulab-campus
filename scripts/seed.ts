/**
 * Repeatable seed. Run with `npm run db:seed`.
 * - Seed courses belong to a system "content" user that cannot sign in.
 * - Courses are matched by slug and lessons by (course, position), so re-running updates
 *   seed text without touching anything a teacher created.
 * - Demo accounts are local only: never created when NODE_ENV=production, unless a public demo server
 *   opts in with PUBLIC_DEMO_ACCOUNTS=true and its own SEED_DEMO_PASSWORD (12+ characters).
 */
import { config } from "dotenv";
config({ path: ".env.local" });
config();

import { randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import meta from "./seed-data/meta.json";
import kk from "./seed-data/content.kk.json";
import ru from "./seed-data/content.ru.json";
import en from "./seed-data/content.en.json";

type LessonContent = {
  title: string;
  objective: string;
  plan: string[];
  sections: { heading: string; text: string }[];
  steps: string[];
  example: string;
  figures: { title: string; description: string }[];
  glossary: { term: string; definition: string }[];
};
type CourseContent = { title: string; description: string; goals: string[]; prerequisites: string; lessons: LessonContent[] };
type Meta = {
  subject: "chemistry" | "physics" | "math" | "languages";
  level: "standard" | "advanced";
  gradeFrom: number;
  gradeTo: number;
  hasAccessibleLab?: boolean;
  lessons: { minutes: number; labKey?: string }[];
};

const contents = { kk, ru, en } as Record<"kk" | "ru" | "en", Record<string, CourseContent>>;
const SYSTEM_USER_ID = "system-content";

async function main() {
  const { db, schema } = await import("../src/lib/db");
  const { auth } = await import("../src/lib/auth");

  // 1. System content owner (no credentials, cannot sign in).
  await db
    .insert(schema.user)
    .values({ id: SYSTEM_USER_ID, name: "EduLab Content Team", email: "content@edulab.invalid", emailVerified: true })
    .onConflictDoNothing();

  // 2. Courses and lessons.
  for (const [slug, m] of Object.entries(meta as Record<string, Meta>)) {
    const [existing] = await db.select().from(schema.courses).where(eq(schema.courses.slug, slug)).limit(1);
    let courseId: string;
    if (existing) {
      if (existing.ownerId !== SYSTEM_USER_ID) {
        console.warn(`skip ${slug}: owned by a real user`);
        continue;
      }
      courseId = existing.id;
      await db
        .update(schema.courses)
        .set({ subject: m.subject, level: m.level, gradeFrom: m.gradeFrom, gradeTo: m.gradeTo, hasAccessibleLab: !!m.hasAccessibleLab, updatedAt: new Date() })
        .where(eq(schema.courses.id, courseId));
    } else {
      const [c] = await db
        .insert(schema.courses)
        .values({
          slug,
          ownerId: SYSTEM_USER_ID,
          subject: m.subject,
          level: m.level,
          gradeFrom: m.gradeFrom,
          gradeTo: m.gradeTo,
          status: "published",
          publishedAt: new Date(),
          hasAccessibleLab: !!m.hasAccessibleLab,
          isDemo: true,
        })
        .returning({ id: schema.courses.id });
      courseId = c.id;
    }

    for (const locale of ["kk", "ru", "en"] as const) {
      const c = contents[locale][slug];
      if (!c) throw new Error(`missing ${locale} content for ${slug}`);
      const values = {
        courseId,
        locale,
        title: c.title,
        description: c.description,
        goals: c.goals,
        prerequisites: c.prerequisites,
        reviewStatus: "draft" as const,
      };
      await db
        .insert(schema.courseTranslations)
        .values(values)
        .onConflictDoUpdate({ target: [schema.courseTranslations.courseId, schema.courseTranslations.locale], set: { ...values, updatedAt: new Date() } });
    }

    for (let i = 0; i < m.lessons.length; i++) {
      const position = i + 1;
      const lm = m.lessons[i];
      const [l] = await db
        .select({ id: schema.lessons.id })
        .from(schema.lessons)
        .where(and(eq(schema.lessons.courseId, courseId), eq(schema.lessons.position, position)))
        .limit(1);
      let lessonId = l?.id;
      if (!lessonId) {
        const [nl] = await db
          .insert(schema.lessons)
          .values({ courseId, position, estMinutes: lm.minutes, status: "published", labKey: lm.labKey ?? null })
          .returning({ id: schema.lessons.id });
        lessonId = nl.id;
      } else {
        await db.update(schema.lessons).set({ estMinutes: lm.minutes, labKey: lm.labKey ?? null }).where(eq(schema.lessons.id, lessonId));
      }
      for (const locale of ["kk", "ru", "en"] as const) {
        const lc = contents[locale][slug].lessons[i];
        if (!lc) throw new Error(`missing ${locale} lesson ${position} for ${slug}`);
        const values = { lessonId, locale, ...lc, reviewStatus: "draft" as const };
        await db
          .insert(schema.lessonTranslations)
          .values(values)
          .onConflictDoUpdate({ target: [schema.lessonTranslations.lessonId, schema.lessonTranslations.locale], set: { ...values, updatedAt: new Date() } });
      }
    }
    console.log(`course ${slug}: ok`);
  }

  // 3. Local demo accounts, created through Better Auth (real password hashing).
  // A public demo server (e.g. for competition judges) may opt in explicitly, but only with its own password.
  const publicDemo = process.env.PUBLIC_DEMO_ACCOUNTS === "true";
  if (publicDemo && (process.env.SEED_DEMO_PASSWORD ?? "").length < 12) {
    throw new Error("PUBLIC_DEMO_ACCOUNTS=true needs SEED_DEMO_PASSWORD of at least 12 characters.");
  }
  const allowDemo = publicDemo || (process.env.NODE_ENV !== "production" && process.env.SEED_DEMO_ACCOUNTS === "true");
  if (!allowDemo) {
    console.log("demo accounts: skipped");
    return;
  }
  const demoPassword = process.env.SEED_DEMO_PASSWORD || "demo-password-123";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || randomBytes(12).toString("base64url");

  async function ensureUser(email: string, name: string, password: string) {
    const [u] = await db.select().from(schema.user).where(eq(schema.user.email, email)).limit(1);
    if (u) return { id: u.id, created: false };
    const res = await auth.api.signUpEmail({ body: { email, password, name } });
    return { id: res.user.id, created: true };
  }

  const learner = await ensureUser("learner@demo.edulab.local", "Әлия Демо", demoPassword);
  const learner2 = await ensureUser("learner2@demo.edulab.local", "Arman Demo", demoPassword);
  const teacher = await ensureUser("teacher@demo.edulab.local", "Гүлнар Демо", demoPassword);
  const admin = await ensureUser("admin@demo.edulab.local", "Admin Demo", adminPassword);

  await db.insert(schema.userRoles).values({ userId: admin.id, role: "admin" }).onConflictDoNothing();
  await db
    .insert(schema.teacherProfiles)
    .values({
      userId: teacher.id,
      status: "approved",
      subjects: ["chemistry"],
      languages: ["kk", "ru"],
      experience: "Демо-профиль / demo profile",
      formats: ["text", "async"],
      reviewedBy: admin.id,
      reviewedAt: new Date(),
    })
    .onConflictDoNothing();
  await db.insert(schema.userRoles).values({ userId: teacher.id, role: "teacher", grantedBy: admin.id }).onConflictDoNothing();

  // Demo class with both learners.
  const [cls] = await db.select().from(schema.classes).where(eq(schema.classes.joinCode, "DEMO-7A")).limit(1);
  const classId =
    cls?.id ??
    (await db.insert(schema.classes).values({ teacherId: teacher.id, name: "7А (демо)", joinCode: "DEMO-7A" }).returning({ id: schema.classes.id }))[0].id;
  for (const uid of [learner.id, learner2.id]) {
    await db.insert(schema.classMemberships).values({ classId, userId: uid }).onConflictDoNothing();
  }

  console.log(publicDemo ? "\nPublic demo accounts (fictional data):" : "\nLocal demo accounts (fictional, local development only):");
  console.log(`  learner@demo.edulab.local / ${learner.created ? demoPassword : "(unchanged)"}`);
  console.log(`  learner2@demo.edulab.local / ${learner2.created ? demoPassword : "(unchanged)"}`);
  console.log(`  teacher@demo.edulab.local / ${teacher.created ? demoPassword : "(unchanged)"}`);
  console.log(`  admin@demo.edulab.local / ${admin.created ? adminPassword + "  (shown once)" : "(unchanged)"}`);
  console.log("  demo class join code: DEMO-7A");
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
