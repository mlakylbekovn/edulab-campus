import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

/**
 * Optimistic redirect only. Every protected page, route handler and server action
 * still checks the real session on the server.
 */
const PROTECTED = ["/home", "/catalog", "/courses", "/lessons", "/tutor", "/achievements", "/profile", "/teacher", "/admin", "/classes", "/lab", "/campus"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (PROTECTED.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
    if (!getSessionCookie(request)) {
      const url = new URL("/sign-in", request.url);
      url.searchParams.set("next", pathname);
      return NextResponse.redirect(url);
    }
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|fonts|sw.js|manifest.webmanifest|favicon.ico|offline).*)"],
};
