import { NextResponse } from "next/server";

export const noStore = { "Cache-Control": "no-store, private" };

export function jsonError(status: number, error: string) {
  return NextResponse.json({ error }, { status, headers: noStore });
}

/** Rejects cross-site state-changing requests (defence in depth on top of SameSite cookies). */
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
