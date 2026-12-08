import "server-only";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "./index";
import { db, schema } from "@/lib/db";

export type Role = "learner" | "teacher" | "admin";

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  roles: Role[];
  teacherStatus: "pending" | "approved" | "rejected" | null;
};

export const getSession = cache(async () => {
  try {
    return await auth.api.getSession({ headers: await headers() });
  } catch {
    return null;
  }
});

/** The signed-in user with server-side roles. Never derived from client input. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await getSession();
  if (!session?.user) return null;
  const [roles, teacher] = await Promise.all([
    db.select({ role: schema.userRoles.role }).from(schema.userRoles).where(eq(schema.userRoles.userId, session.user.id)),
    db
      .select({ status: schema.teacherProfiles.status })
      .from(schema.teacherProfiles)
      .where(eq(schema.teacherProfiles.userId, session.user.id))
      .limit(1),
  ]);
  return {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    roles: roles.map((r) => r.role),
    teacherStatus: teacher[0]?.status ?? null,
  };
});

/** For pages: redirects to /sign-in when there is no session. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  return user;
}

export async function requireRole(role: Role): Promise<CurrentUser> {
  const user = await requireUser();
  if (!user.roles.includes(role)) redirect("/forbidden");
  return user;
}

export function hasRole(user: CurrentUser | null, role: Role) {
  return !!user?.roles.includes(role);
}

/** Teachers can author content once they have applied; working with children's groups needs approval. */
export function canAuthor(user: CurrentUser | null) {
  return !!user && (user.roles.includes("teacher") || user.teacherStatus === "pending" || user.roles.includes("admin"));
}
