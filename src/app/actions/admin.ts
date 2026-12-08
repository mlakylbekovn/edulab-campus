"use server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { audit, notify } from "@/features/teacher/server";

/** Admin-only: approve or decline a teacher application. Grants/revokes the teacher role and writes the audit log. */
export async function reviewTeacherAction(userId: string, decision: "approved" | "rejected", _: unknown, fd: FormData) {
  const admin = await getCurrentUser();
  if (!admin?.roles.includes("admin")) return { ok: false as const, error: "forbidden" };
  const note = z.string().trim().max(1000).safeParse(fd.get("note") ?? "");
  if (!note.success || !["approved", "rejected"].includes(decision)) return { ok: false as const, error: "invalid" };
  const [p] = await db.select().from(schema.teacherProfiles).where(eq(schema.teacherProfiles.userId, userId)).limit(1);
  if (!p) return { ok: false as const, error: "not_found" };
  await db.transaction(async (tx) => {
    await tx
      .update(schema.teacherProfiles)
      .set({ status: decision, reviewedBy: admin.id, reviewedAt: new Date(), reviewNote: note.data || null, updatedAt: new Date() })
      .where(eq(schema.teacherProfiles.userId, userId));
    if (decision === "approved") {
      await tx.insert(schema.userRoles).values({ userId, role: "teacher", grantedBy: admin.id }).onConflictDoNothing();
    } else {
      await tx.delete(schema.userRoles).where(and(eq(schema.userRoles.userId, userId), eq(schema.userRoles.role, "teacher")));
    }
  });
  await audit(admin.id, `teacher.${decision}`, "user", userId, { note: note.data ? "provided" : "none" });
  await notify(userId, `teacher.${decision}`);
  // No revalidation here: the card stays on screen with its result, so focus and the status message are not lost.
  return { ok: true as const, decision };
}
