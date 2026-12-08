"use server";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { isLocale, LOCALE_COOKIE } from "@/lib/i18n/config";
import { getSession } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";

export async function setLocaleAction(locale: string) {
  if (!isLocale(locale)) return { ok: false };
  const store = await cookies();
  store.set(LOCALE_COOKIE, locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: false });
  const session = await getSession();
  if (session?.user) {
    await db.update(schema.learnerProfiles).set({ locale, updatedAt: new Date() }).where(eq(schema.learnerProfiles.userId, session.user.id));
  }
  return { ok: true };
}
