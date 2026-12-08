import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getLocale } from "@/lib/i18n/server";
import { jsonError, noStore } from "@/lib/http";
import { canReadLesson } from "@/lib/permissions";
import { getCourseBySlug, getLessonFull } from "@/features/learning/server/content";

export const dynamic = "force-dynamic";

/**
 * Offline package of a published course the user may read: lesson text only (no personal data,
 * no answer keys, no progress). Download is an explicit user action.
 */
export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "auth");
  const { slug } = await ctx.params;
  if (!/^[a-z0-9-]{2,60}$/.test(slug)) return jsonError(400, "invalid");
  const locale = await getLocale();
  const data = await getCourseBySlug(locale, slug, user.id);
  if (!data?.tr || !data.course.offlineAvailable) return jsonError(404, "not_found");
  const lessons = [];
  for (const l of data.lessons.filter((x) => x.status === "published")) {
    if (!(await canReadLesson(user, l.id)).ok) return jsonError(403, "forbidden");
    const full = await getLessonFull(locale, l.id);
    if (!full?.tr) continue;
    const { title, objective, plan, sections, steps, example, figures, glossary } = full.tr;
    lessons.push({ id: l.id, position: l.position, version: l.version, contentLocale: full.tr.locale, title, objective, plan, sections, steps, example, figures, glossary });
  }
  if (!lessons.length) return jsonError(404, "not_found");
  const body = { format: 1, slug, locale, course: { title: data.tr.title, description: data.tr.description }, lessons };
  const version = createHash("sha256").update(JSON.stringify(body)).digest("hex").slice(0, 12);
  const meta = new URL(req.url).searchParams.get("meta") === "1";
  return NextResponse.json(meta ? { version } : { ...body, version }, { headers: noStore });
}
