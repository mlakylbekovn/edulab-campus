import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { jsonError, noStore, sameOrigin } from "@/lib/http";
import { submitSchema } from "@/lib/validation/quiz";
import { submitAttempt } from "@/features/quizzes/server";

export const dynamic = "force-dynamic";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return jsonError(403, "origin");
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "auth");
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return jsonError(400, "invalid");
  const parsed = submitSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError(400, "invalid");
  const r = await submitAttempt(user, id, parsed.data.answers, parsed.data.idempotencyKey);
  if (!r.ok) return jsonError(r.status, r.error);
  return NextResponse.json(r.result, { headers: noStore });
}
