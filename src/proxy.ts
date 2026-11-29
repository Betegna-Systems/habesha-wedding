import { NextResponse, type NextRequest } from "next/server";

/**
 * 1. "/" → "/am" or "/en" based on the browser's languages.
 * 2. Optimistic gate for the dashboard: no session cookie → login. This is only a UX
 *    shortcut; every dashboard page and action checks the session in the database.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname === "/") {
    const prefersAmharic = /(^|,)\s*am\b/i.test(request.headers.get("accept-language") ?? "");
    return NextResponse.redirect(new URL(prefersAmharic ? "/am" : "/en", request.url));
  }

  const dash = /^\/(en|am)\/(dashboard|admin)(\/|$)/.exec(pathname);
  if (dash && !request.cookies.has("sid")) {
    const url = new URL(`/${dash[1]}/login`, request.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/(en|am)/dashboard/:path*", "/(en|am)/admin/:path*"],
};
