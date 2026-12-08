import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/* ------------------------------------------------------------------ */
/* Better Auth core tables                                             */
/* ------------------------------------------------------------------ */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("account_user_idx").on(t.userId)],
);

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* Roles and profiles                                                  */
/* ------------------------------------------------------------------ */

export const roleEnum = pgEnum("role", ["learner", "teacher", "admin"]);
export const localeEnum = pgEnum("locale", ["kk", "ru", "en"]);

const ts = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

/** Granted roles. Rows are only written by trusted server code (sign-up = learner, admin approval = teacher). */
export const userRoles = pgTable(
  "user_roles",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: roleEnum("role").notNull(),
    grantedBy: text("granted_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: ts.createdAt,
  },
  (t) => [primaryKey({ columns: [t.userId, t.role] })],
);

export const learnerProfiles = pgTable("learner_profiles", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  learnerType: text("learner_type", { enum: ["school", "university"] }).notNull().default("school"),
  grade: integer("grade"),
  level: text("level", { enum: ["standard", "advanced"] }).notNull().default("standard"),
  subjects: text("subjects").array().notNull().default(sql`'{}'::text[]`),
  locale: localeEnum("locale").notNull().default("kk"),
  timeZone: text("time_zone").notNull().default("Asia/Almaty"),
  onboardingDone: boolean("onboarding_done").notNull().default(false),
  ...ts,
});

export const teacherStatusEnum = pgEnum("teacher_status", ["pending", "approved", "rejected"]);

export const teacherProfiles = pgTable("teacher_profiles", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  status: teacherStatusEnum("status").notNull().default("pending"),
  displayNameLatin: text("display_name_latin"),
  subjects: text("subjects").array().notNull().default(sql`'{}'::text[]`),
  languages: text("languages").array().notNull().default(sql`'{}'::text[]`),
  experience: text("experience").notNull().default(""),
  qualification: text("qualification").notNull().default(""),
  formats: text("formats").array().notNull().default(sql`'{}'::text[]`),
  maxSessionsPerDay: integer("max_sessions_per_day").notNull().default(3),
  breakMinutes: integer("break_minutes").notNull().default(15),
  reviewedBy: text("reviewed_by").references(() => user.id, { onDelete: "set null" }),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  reviewNote: text("review_note"),
  ...ts,
});

/**
 * Personal interface and learning-delivery preferences. Never contains diagnoses.
 * `shareWithTeachers` lists the individual delivery needs the learner allowed teachers to see.
 */
export const accessibilityPreferences = pgTable("accessibility_preferences", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  prefs: jsonb("prefs").$type<Record<string, unknown>>().notNull().default({}),
  shareWithTeachers: text("share_with_teachers").array().notNull().default(sql`'{}'::text[]`),
  ...ts,
});

/* ------------------------------------------------------------------ */
/* Content                                                             */
/* ------------------------------------------------------------------ */

export const subjectEnum = pgEnum("subject", ["chemistry", "physics", "math", "languages"]);
export const publishStatusEnum = pgEnum("publish_status", ["draft", "published", "archived"]);
export const reviewStatusEnum = pgEnum("review_status", ["verified", "draft", "machine"]);

export const courses = pgTable(
  "courses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    subject: subjectEnum("subject").notNull(),
    level: text("level", { enum: ["standard", "advanced"] }).notNull().default("standard"),
    gradeFrom: integer("grade_from"),
    gradeTo: integer("grade_to"),
    sourceLocale: localeEnum("source_locale").notNull().default("kk"),
    status: publishStatusEnum("status").notNull().default("draft"),
    hasTextVersion: boolean("has_text_version").notNull().default(true),
    hasAccessibleLab: boolean("has_accessible_lab").notNull().default(false),
    offlineAvailable: boolean("offline_available").notNull().default(true),
    /** Marks fictional demo content created by the seed script. */
    isDemo: boolean("is_demo").notNull().default(false),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    ...ts,
  },
  (t) => [index("courses_owner_idx").on(t.ownerId), index("courses_status_idx").on(t.status)],
);

export const courseTranslations = pgTable(
  "course_translations",
  {
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    locale: localeEnum("locale").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    goals: jsonb("goals").$type<string[]>().notNull().default([]),
    prerequisites: text("prerequisites").notNull().default(""),
    reviewStatus: reviewStatusEnum("review_status").notNull().default("draft"),
    ...ts,
  },
  (t) => [primaryKey({ columns: [t.courseId, t.locale] })],
);

export type LessonSection = { heading: string; text: string };
export type LessonFigure = { title: string; description: string };

export const lessons = pgTable(
  "lessons",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    estMinutes: integer("est_minutes").notNull().default(15),
    status: publishStatusEnum("status").notNull().default("draft"),
    /** Optional interactive lab key, e.g. "atom". Every lab has a 2D accessible version. */
    labKey: text("lab_key"),
    /** Bumped on every saved edit; used for autosave conflict detection and offline packages. */
    version: integer("version").notNull().default(1),
    ...ts,
  },
  (t) => [index("lessons_course_idx").on(t.courseId, t.position)],
);

export const lessonTranslations = pgTable(
  "lesson_translations",
  {
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    locale: localeEnum("locale").notNull(),
    title: text("title").notNull(),
    objective: text("objective").notNull().default(""),
    plan: jsonb("plan").$type<string[]>().notNull().default([]),
    sections: jsonb("sections").$type<LessonSection[]>().notNull().default([]),
    steps: jsonb("steps").$type<string[]>().notNull().default([]),
    example: text("example").notNull().default(""),
    figures: jsonb("figures").$type<LessonFigure[]>().notNull().default([]),
    glossary: jsonb("glossary").$type<{ term: string; definition: string }[]>().notNull().default([]),
    reviewStatus: reviewStatusEnum("review_status").notNull().default("draft"),
    ...ts,
  },
  (t) => [primaryKey({ columns: [t.lessonId, t.locale] })],
);

/* ------------------------------------------------------------------ */
/* Learning progress and points                                        */
/* ------------------------------------------------------------------ */

export const enrollments = pgTable(
  "enrollments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    status: text("status", { enum: ["active", "cancelled"] }).notNull().default("active"),
    ...ts,
  },
  (t) => [uniqueIndex("enrollments_user_course_uq").on(t.userId, t.courseId)],
);

export const lessonProgress = pgTable(
  "lesson_progress",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    lastStep: integer("last_step").notNull().default(0),
    viewMode: text("view_mode").notNull().default("text"),
    /** The learner marked the lesson as studied. Does not prove understanding. */
    completedAt: timestamp("completed_at", { withTimezone: true }),
    /** Confirmed mastery: a passing quiz or completed lab. */
    masteredAt: timestamp("mastered_at", { withTimezone: true }),
    ...ts,
  },
  (t) => [uniqueIndex("lesson_progress_user_lesson_uq").on(t.userId, t.lessonId)],
);

export const pointEvents = pgTable(
  "point_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    reason: text("reason", { enum: ["enroll", "lesson_complete", "quiz_correct", "lab_complete"] }).notNull(),
    refKey: text("ref_key").notNull(),
    points: integer("points").notNull(),
    createdAt: ts.createdAt,
  },
  (t) => [
    uniqueIndex("point_events_user_reason_ref_uq").on(t.userId, t.reason, t.refKey),
    check("point_events_points_positive", sql`${t.points} > 0`),
  ],
);

export const userAchievements = pgTable(
  "user_achievements",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    unlockedAt: timestamp("unlocked_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.code] })],
);

/* ------------------------------------------------------------------ */
/* Quizzes                                                             */
/* ------------------------------------------------------------------ */

export const quizzes = pgTable(
  "quizzes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    assignmentId: uuid("assignment_id"),
    locale: localeEnum("locale").notNull(),
    level: text("level").notNull().default("standard"),
    lessonVersion: integer("lesson_version").notNull().default(1),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    source: text("source", { enum: ["ai", "teacher", "seed"] }).notNull().default("ai"),
    /** Reward block key: points are granted once per (user, block), whatever quiz generation is used. */
    rewardKey: text("reward_key").notNull(),
    createdAt: ts.createdAt,
  },
  (t) => [index("quizzes_lesson_idx").on(t.lessonId)],
);

export const quizQuestions = pgTable(
  "quiz_questions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    quizId: uuid("quiz_id")
      .notNull()
      .references(() => quizzes.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    prompt: text("prompt").notNull(),
    options: jsonb("options").$type<string[]>().notNull(),
    /** Server-only. Never select into client payloads before submission. */
    correctIndex: integer("correct_index").notNull(),
    explanation: text("explanation").notNull(),
  },
  (t) => [
    uniqueIndex("quiz_questions_quiz_pos_uq").on(t.quizId, t.position),
    check("quiz_questions_correct_range", sql`${t.correctIndex} between 0 and 3`),
  ],
);

export const quizAttempts = pgTable(
  "quiz_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    quizId: uuid("quiz_id")
      .notNull()
      .references(() => quizzes.id, { onDelete: "cascade" }),
    learnerId: text("learner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    attemptNo: integer("attempt_no").notNull(),
    status: text("status", { enum: ["in_progress", "submitted"] }).notNull().default("in_progress"),
    score: integer("score"),
    total: integer("total"),
    idempotencyKey: text("idempotency_key"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("quiz_attempts_quiz_learner_no_uq").on(t.quizId, t.learnerId, t.attemptNo),
    uniqueIndex("quiz_attempts_idem_uq").on(t.idempotencyKey),
    index("quiz_attempts_learner_idx").on(t.learnerId),
  ],
);

export const quizAnswers = pgTable(
  "quiz_answers",
  {
    attemptId: uuid("attempt_id")
      .notNull()
      .references(() => quizAttempts.id, { onDelete: "cascade" }),
    questionId: uuid("question_id")
      .notNull()
      .references(() => quizQuestions.id, { onDelete: "cascade" }),
    selectedIndex: integer("selected_index"),
    isCorrect: boolean("is_correct").notNull().default(false),
  },
  (t) => [primaryKey({ columns: [t.attemptId, t.questionId] })],
);

/* ------------------------------------------------------------------ */
/* AI tutor                                                            */
/* ------------------------------------------------------------------ */

export const tutorThreads = pgTable(
  "tutor_threads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    lessonId: uuid("lesson_id").references(() => lessons.id, { onDelete: "set null" }),
    ...ts,
  },
  (t) => [index("tutor_threads_user_idx").on(t.userId)],
);

export const tutorMessages = pgTable(
  "tutor_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    threadId: uuid("thread_id")
      .notNull()
      .references(() => tutorThreads.id, { onDelete: "cascade" }),
    role: text("role", { enum: ["user", "assistant"] }).notNull(),
    content: text("content").notNull(),
    /** Client-generated id so a retried send is not stored twice. */
    clientId: text("client_id"),
    createdAt: ts.createdAt,
  },
  (t) => [
    index("tutor_messages_thread_idx").on(t.threadId, t.createdAt),
    uniqueIndex("tutor_messages_client_uq").on(t.threadId, t.clientId),
  ],
);

/* ------------------------------------------------------------------ */
/* Classes, assignments, feedback                                      */
/* ------------------------------------------------------------------ */

export const classes = pgTable(
  "classes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    teacherId: text("teacher_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    joinCode: text("join_code").notNull().unique(),
    sessionStatus: text("session_status", { enum: ["idle", "live", "ended"] }).notNull().default("idle"),
    leaderboardEnabled: boolean("leaderboard_enabled").notNull().default(false),
    ...ts,
  },
  (t) => [index("classes_teacher_idx").on(t.teacherId)],
);

export const classMemberships = pgTable(
  "class_memberships",
  {
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    status: text("status", { enum: ["active", "removed"] }).notNull().default("active"),
    createdAt: ts.createdAt,
  },
  (t) => [primaryKey({ columns: [t.classId, t.userId] })],
);

export const assignments = pgTable(
  "assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    instructions: text("instructions").notNull().default(""),
    format: text("format", { enum: ["quiz", "text", "any"] }).notNull().default("any"),
    dueAt: timestamp("due_at", { withTimezone: true }),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    ...ts,
  },
  (t) => [index("assignments_class_idx").on(t.classId)],
);

export const submissions = pgTable(
  "submissions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    assignmentId: uuid("assignment_id")
      .notNull()
      .references(() => assignments.id, { onDelete: "cascade" }),
    learnerId: text("learner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    text: text("text").notNull().default(""),
    quizAttemptId: uuid("quiz_attempt_id").references(() => quizAttempts.id, { onDelete: "set null" }),
    status: text("status", { enum: ["submitted", "reviewed"] }).notNull().default("submitted"),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("submissions_assignment_learner_uq").on(t.assignmentId, t.learnerId)],
);

export const teacherFeedback = pgTable(
  "teacher_feedback",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    submissionId: uuid("submission_id")
      .notNull()
      .references(() => submissions.id, { onDelete: "cascade" }),
    teacherId: text("teacher_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    createdAt: ts.createdAt,
  },
  (t) => [index("teacher_feedback_submission_idx").on(t.submissionId)],
);

export const sessionMessages = pgTable(
  "session_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    authorId: text("author_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    kind: text("kind", { enum: ["message", "question", "format_request"] }).notNull().default("message"),
    createdAt: ts.createdAt,
  },
  (t) => [index("session_messages_class_idx").on(t.classId, t.createdAt)],
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    payload: jsonb("payload").$type<Record<string, string>>().notNull().default({}),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: ts.createdAt,
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.createdAt)],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: text("actor_id").references(() => user.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    targetType: text("target_type").notNull(),
    targetId: text("target_id").notNull(),
    details: jsonb("details").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: ts.createdAt,
  },
  (t) => [index("audit_logs_target_idx").on(t.targetType, t.targetId)],
);

/* ------------------------------------------------------------------ */
/* Relations                                                           */
/* ------------------------------------------------------------------ */

export const coursesRelations = relations(courses, ({ many, one }) => ({
  translations: many(courseTranslations),
  lessons: many(lessons),
  owner: one(user, { fields: [courses.ownerId], references: [user.id] }),
}));
export const courseTranslationsRelations = relations(courseTranslations, ({ one }) => ({
  course: one(courses, { fields: [courseTranslations.courseId], references: [courses.id] }),
}));
export const lessonsRelations = relations(lessons, ({ many, one }) => ({
  translations: many(lessonTranslations),
  course: one(courses, { fields: [lessons.courseId], references: [courses.id] }),
}));
export const lessonTranslationsRelations = relations(lessonTranslations, ({ one }) => ({
  lesson: one(lessons, { fields: [lessonTranslations.lessonId], references: [lessons.id] }),
}));
