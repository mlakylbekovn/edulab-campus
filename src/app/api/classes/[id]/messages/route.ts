import { and, asc, eq, gt } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { jsonError, noStore, sameOrigin } from "@/lib/http";
import { isClassMember } from "@/lib/permissions";
import { rateLimit } from "@/lib/redis";

export const dynamic = "force-dynamic";

/** Members and the class teacher only. */
async function access(classId: string) {
  const user = await getCurrentUser();
  if (!user) return { error: jsonError(401, "auth") };
  if (!z.uuid().safeParse(classId).success) return { error: jsonError(400, "invalid") };
  const [cls] = await db.select().from(schema.classes).where(eq(schema.classes.id, classId)).limit(1);
  if (!cls) return { error: jsonError(404, "not_found") };
  const isTeacher = cls.teacherId === user.id || user.roles.includes("admin");
  if (!isTeacher && !(await isClassMember(user.id, classId))) return { error: jsonError(403, "forbidden") };
  return { user, cls, isTeacher };
}

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const a = await access(id);
  if ("error" in a) return a.error;
  const after = new URL(req.url).searchParams.get("after");
  const afterDate = after && !Number.isNaN(Date.parse(after)) ? new Date(after) : null;
  const rows = await db
    .select({
      id: schema.sessionMessages.id,
      text: schema.sessionMessages.text,
      kind: schema.sessionMessages.kind,
      createdAt: schema.sessionMessages.createdAt,
      authorId: schema.sessionMessages.authorId,
      authorName: schema.user.name,
    })
    .from(schema.sessionMessages)
    .innerJoin(schema.user, eq(schema.user.id, schema.sessionMessages.authorId))
    .where(afterDate ? and(eq(schema.sessionMessages.classId, id), gt(schema.sessionMessages.createdAt, afterDate)) : eq(schema.sessionMessages.classId, id))
    .orderBy(asc(schema.sessionMessages.createdAt))
    .limit(200);
  return NextResponse.json(
    {
      status: a.cls.sessionStatus,
      messages: rows.map((r) => ({ ...r, isTeacher: r.authorId === a.cls.teacherId, mine: r.authorId === a.user.id, authorId: undefined })),
    },
    { headers: noStore },
  );
}

const body = z.object({ text: z.string().trim().min(1).max(2000), kind: z.enum(["message", "question", "format_request"]) });

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return jsonError(403, "origin");
  const { id } = await ctx.params;
  const a = await access(id);
  if ("error" in a) return a.error;
  const p = body.safeParse(await req.json().catch(() => null));
  if (!p.success) return jsonError(400, "invalid");
  const rl = await rateLimit(`room:${a.user.id}`, 60, 60);
  if (!rl.ok && rl.reason === "limit") return jsonError(429, "limit");
  const [m] = await db.insert(schema.sessionMessages).values({ classId: id, authorId: a.user.id, text: p.data.text, kind: p.data.kind }).returning({ id: schema.sessionMessages.id, createdAt: schema.sessionMessages.createdAt });
  return NextResponse.json(m, { headers: noStore });
}
