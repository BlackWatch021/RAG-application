// Route guard (Next.js 16 calls this "proxy"; it used to be "middleware").
// Runs on the server BEFORE a /spaces page loads: no login cookie → go to /login.
// It's only a quick first check. The real check is the API itself: an expired or fake
// cookie gets a 401 from GET /api/me, and the page then sends the user to /login.
//
// It deliberately does NOT run on /api/*: Next buffers request bodies that pass through
// here (10 MB max), which would cut off PDF uploads.
import { type NextRequest, NextResponse } from "next/server";

export function proxy(request: NextRequest) {
  if (!request.cookies.has("token")) {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", request.nextUrl.pathname); // come back here after logging in
    return NextResponse.redirect(login);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/spaces/:path*", "/spaces"],
};
