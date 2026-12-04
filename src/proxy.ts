import { NextResponse, type NextRequest } from "next/server";
import { readSession, SESSION_COOKIE } from "./lib/auth/session";
import { isDemoMode } from "./lib/demo";
import { updateSupabaseSession } from "./lib/supabase/middleware";

function isPublic(pathname: string): boolean {
  return (
    pathname === "/connexion" ||
    pathname.startsWith("/demande") ||
    pathname.startsWith("/devis/") ||
    pathname.startsWith("/factures/") ||
    pathname.startsWith("/api/cron/") ||
    pathname.startsWith("/api/webhooks/") ||
    pathname.startsWith("/api/devis/") ||
    pathname.startsWith("/icon")
  );
}

export async function proxy(request: NextRequest) {
  if (!isDemoMode()) return updateSupabaseSession(request);
  if (isPublic(request.nextUrl.pathname)) return NextResponse.next();
  const userId = readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!userId) {
    const url = request.nextUrl.clone();
    url.pathname = "/connexion";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
