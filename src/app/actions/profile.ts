"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { SHAREABLE_NEEDS } from "@/features/accessibility/needs";


const profileSchema = z.object({
  learnerType: z.enum(["school", "university"]),
  grade: z.coerce.number().int().min(5).max(11).nullable().catch(null),
  level: z.enum(["standard", "advanced"]),
  timeZone: z.string().max(64).refine((tz) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: tz });
      return true;
    } catch {
      return false;
    }
  }),
  stepByStep: z.boolean(),
  captions: z.boolean(),
  keyboard: z.boolean(),
  audio: z.boolean(),
  extraTime: z.boolean(),
  calmPace: z.boolean(),
  easyReading: z.boolean(),
  communication: z.enum(["text", "voice", "async"]),
  share: z.array(z.enum(SHAREABLE_NEEDS)),
});

export type ProfileState = { status: "idle" | "saved" | "error" };

export async function saveProfileAction(_: ProfileState, fd: FormData): Promise<ProfileState> {
  const user = await getCurrentUser();
  if (!user) return { status: "error" };
  const b = (k: string) => fd.get(k) === "on";
  const parsed = profileSchema.safeParse({
    learnerType: fd.get("learnerType"),
    grade: fd.get("grade") || null,
    level: fd.get("level"),
    timeZone: fd.get("timeZone"),
    stepByStep: b("stepByStep"),
    captions: b("captions"),
    keyboard: b("keyboard"),
    audio: b("audio"),
    extraTime: b("extraTime"),
    calmPace: b("calmPace"),
    easyReading: b("easyReading"),
    communication: fd.get("communication"),
    share: fd.getAll("share"),
  });
  if (!parsed.success) return { status: "error" };
  const p = parsed.data;
  await db
    .update(schema.learnerProfiles)
    .set({
      learnerType: p.learnerType,
      grade: p.learnerType === "school" ? p.grade : null,
      level: p.level,
      timeZone: p.timeZone,
      onboardingDone: true,
      updatedAt: new Date(),
    })
    .where(eq(schema.learnerProfiles.userId, user.id));
  const prefs = {
    stepByStep: p.stepByStep,
    captions: p.captions,
    keyboard: p.keyboard,
    audio: p.audio,
    extraTime: p.extraTime,
    calmPace: p.calmPace,
    easyReading: p.easyReading,
    communication: p.communication,
  };
  await db
    .insert(schema.accessibilityPreferences)
    .values({ userId: user.id, prefs, shareWithTeachers: p.share })
    .onConflictDoUpdate({ target: schema.accessibilityPreferences.userId, set: { prefs, shareWithTeachers: p.share, updatedAt: new Date() } });
  revalidatePath("/profile");
  return { status: "saved" };
}

export async function joinClassAction(_: { status: string; name?: string }, fd: FormData) {
  const user = await getCurrentUser();
  if (!user) return { status: "error" };
  const code = String(fd.get("code") ?? "").trim().toUpperCase();
  if (!/^[A-Z0-9-]{4,20}$/.test(code)) return { status: "error" };
  const [cls] = await db.select().from(schema.classes).where(eq(schema.classes.joinCode, code)).limit(1);
  if (!cls) return { status: "error" };
  await db
    .insert(schema.classMemberships)
    .values({ classId: cls.id, userId: user.id })
    .onConflictDoUpdate({ target: [schema.classMemberships.classId, schema.classMemberships.userId], set: { status: "active" } });
  await db.insert(schema.notifications).values({ userId: cls.teacherId, kind: "class.joined", payload: { className: cls.name, learner: user.name } });
  revalidatePath("/profile");
  revalidatePath("/home");
  return { status: "joined", name: cls.name };
}

export async function leaveClassAction(classId: string) {
  const user = await getCurrentUser();
  if (!user || !z.uuid().safeParse(classId).success) return { ok: false };
  await db
    .update(schema.classMemberships)
    .set({ status: "removed" })
    .where(and(eq(schema.classMemberships.classId, classId), eq(schema.classMemberships.userId, user.id)));
  revalidatePath("/profile");
  return { ok: true };
}
