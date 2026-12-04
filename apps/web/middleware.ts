import { NextResponse, type NextRequest } from "next/server";

/**
 * Public URLs are lower-case: /Pricing → 301 /pricing (audit G). Only the public site runs through here; the app, APIs and
 * invite/sign-in links (which can carry mixed-case ids) are excluded by the matcher. No language redirect: crawlers and people
 * always get the URL they asked for (the French site lives at /fr).
 */
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname !== pathname.toLowerCase()) {
    const url = req.nextUrl.clone();
    url.pathname = pathname.toLowerCase();
    return NextResponse.redirect(url, 301);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|app|admin|b2b|examiner|onboarding|auth|join|squad|sign-in|og/|.*\\..*).+)"],
};
