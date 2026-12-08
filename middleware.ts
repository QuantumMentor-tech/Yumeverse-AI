import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

const NOINDEX_PREFIXES = [
  "/admin",
  "/api",
  "/settings",
  "/chat",
  "/create",
  "/my-characters",
  "/profile",
  "/login",
  "/signup",
  "/onboarding",
  "/accept-legal",
  "/appeals",
  "/account-restricted",
  "/maintenance",
  "/offline",
  "/logout",
];

const MAINTENANCE_BYPASS_PREFIXES = [
  "/maintenance",
  "/login",
  "/auth",
  "/admin",
  "/api/health",
  "/api/internal/health-detail",
  "/api/admin",
];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    process.env.MAINTENANCE_MODE === "true" &&
    !MAINTENANCE_BYPASS_PREFIXES.some((p) => pathname.startsWith(p))
  ) {
    return NextResponse.redirect(new URL("/maintenance", request.url));
  }

  const response = await updateSession(request);

  const siteNoindex = process.env.SITE_NOINDEX !== "false";
  if (
    siteNoindex ||
    NOINDEX_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  ) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
