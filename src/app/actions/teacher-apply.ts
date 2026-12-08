"use server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";

const applySchema = z.object({
  subjects: z.array(z.enum(["chemistry", "physics", "math", "languages"])).max(4).default([]),
  languages: z.array(z.enum(["kk", "ru", "en"])).max(3).default([]),
  experience: z.string().trim().max(2000).default(""),
  qualification: z.string().trim().max(2000).default(""),
  formats: z.array(z.enum(["text", "voice", "async"])).max(3).default([]),
});

/** Creates a *pending* teacher application. The teacher role itself is only granted by an admin. */
export async function applyTeacherAction(input: unknown = {}) {
  const user = await getCurrentUser();
  if (!user) return { ok: false as const, error: "auth" as const };
  const parsed = applySchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: "invalid" as const };
  await db
    .insert(schema.teacherProfiles)
    .values({ userId: user.id, status: "pending", ...parsed.data })
    .onConflictDoUpdate({
      target: schema.teacherProfiles.userId,
      set: { ...parsed.data, updatedAt: new Date() },
    });
  await db.insert(schema.auditLogs).values({ actorId: user.id, action: "teacher.apply", targetType: "user", targetId: user.id });
  return { ok: true as const };
}
