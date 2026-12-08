import "server-only";
import type { CurrentUser } from "@/lib/auth/session";
import type { Locale } from "@/lib/i18n/config";
import { getContinueCourses } from "@/features/learning/server/home";
import { resolveLabLesson } from "@/features/lab/server";

export type Hotspot = { key: "board" | "atom" | "shelf" | "hologram"; href: string | null; subject?: string; missing?: "noNextLesson" | "labLocked"; detail?: string };

/** Hotspot targets resolved on the server for this user (access, slugs and lesson IDs). */
export async function resolveHotspots(user: CurrentUser, locale: Locale): Promise<Record<string, Hotspot[]>> {
  const [cont, labLesson] = await Promise.all([getContinueCourses(user.id, locale, 1), resolveLabLesson(user, "atom")]);
  const next = cont.find((c) => c.nextLesson)?.nextLesson ?? null;
  return {
    library: ["chemistry", "physics", "math", "languages"].map((s) => ({ key: "shelf", subject: s, href: `/catalog?subject=${s}` })),
    lab: [labLesson ? { key: "atom", href: `/lab/atom?lesson=${labLesson}` } : { key: "atom", href: null, missing: "labLocked" }],
    hall: [next ? { key: "board", href: `/lessons/${next.id}`, detail: next.title } : { key: "board", href: null, missing: "noNextLesson" }],
    ai: [{ key: "hologram", href: "/tutor" }],
    sport: [],
    cafe: [],
  };
}
