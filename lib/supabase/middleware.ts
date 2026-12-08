import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { verifySameOrigin } from "@/lib/api/csrf";

const PROTECTED_PREFIXES = [
  "/profile",
  "/settings",
  "/onboarding",
  "/chat",
  "/create",
  "/my-characters",
  "/appeals",
  "/accept-legal",
  "/account-restricted",
];
const AUTH_ROUTES = ["/login", "/signup"];
const PUBLIC_BYPASS_PREFIXES = [
  "/auth/callback",
  "/logout",
  "/terms",
  "/privacy",
  "/dmca",
  "/content-policy",
  "/acceptable-use",
  "/cookies",
];

export async function updateSession(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // CSRF origin check on state-changing API routes (webhooks use signature verification)
  if (
    pathname.startsWith("/api/") &&
    !pathname.startsWith("/api/age-verification/webhook") &&
    !verifySameOrigin(request)
  ) {
    return NextResponse.json(
      { error: { code: "CSRF_REJECTED", message: "Invalid request origin." } },
      { status: 403 }
    );
  }

  let supabaseResponse = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return supabaseResponse;
  }

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(
        cookiesToSet: { name: string; value: string; options?: CookieOptions }[]
      ) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isAdminRoute = pathname.startsWith("/admin");
  const isProtected = PROTECTED_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );
  const isAuthRoute = AUTH_ROUTES.some((route) => pathname.startsWith(route));
  const isBypass = PUBLIC_BYPASS_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );

  // Return 404 to unauthenticated users on /admin so it is not discoverable
  if (!user && isAdminRoute) {
    return NextResponse.rewrite(new URL("/not-found", request.url), {
      status: 404,
    });
  }

  if (!user && isProtected) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("returnTo", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  if (user && !isBypass) {
    const { data: profile } = await supabase
      .from("profiles")
      .select(
        "birthdate, role, status, status_until, terms_version_accepted"
      )
      .eq("id", user.id)
      .maybeSingle();

    const isStaff =
      profile?.role === "moderator" || profile?.role === "admin";

    if (isAdminRoute) {
      if (!isStaff) {
        return NextResponse.rewrite(new URL("/not-found", request.url), {
          status: 404,
        });
      }
      const mfaRequired = process.env.ADMIN_MFA_REQUIRED !== "false";
      if (mfaRequired && !pathname.startsWith("/admin/mfa")) {
        const { data: aal } =
          await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        if (aal?.currentLevel !== "aal2") {
          const mfaUrl = request.nextUrl.clone();
          mfaUrl.pathname = "/admin/mfa";
          mfaUrl.search = "";
          return NextResponse.redirect(mfaUrl);
        }
      }
    }

    // Suspension / Ban check
    const isRestricted =
      profile?.status === "banned" ||
      (profile?.status === "suspended" &&
        (!profile.status_until ||
          new Date(profile.status_until).getTime() > Date.now()));

    if (
      isRestricted &&
      !pathname.startsWith("/account-restricted") &&
      !pathname.startsWith("/appeals")
    ) {
      const restrictedUrl = request.nextUrl.clone();
      restrictedUrl.pathname = "/account-restricted";
      restrictedUrl.search = "";
      return NextResponse.redirect(restrictedUrl);
    }

    const hasBirthdate = Boolean(profile?.birthdate);
    if (!hasBirthdate && !pathname.startsWith("/onboarding")) {
      const onboardingUrl = request.nextUrl.clone();
      onboardingUrl.pathname = "/onboarding";
      onboardingUrl.search = "";
      return NextResponse.redirect(onboardingUrl);
    }

    const currentTerms = process.env.LEGAL_TERMS_VERSION || "2026-12-01";
    if (
      hasBirthdate &&
      !isRestricted &&
      profile?.terms_version_accepted &&
      profile.terms_version_accepted !== currentTerms &&
      !pathname.startsWith("/accept-legal")
    ) {
      const acceptUrl = request.nextUrl.clone();
      acceptUrl.pathname = "/accept-legal";
      acceptUrl.search = "";
      return NextResponse.redirect(acceptUrl);
    }

    if (hasBirthdate && (pathname.startsWith("/onboarding") || isAuthRoute)) {
      const homeUrl = request.nextUrl.clone();
      homeUrl.pathname = "/";
      homeUrl.search = "";
      return NextResponse.redirect(homeUrl);
    }
  }

  return supabaseResponse;
}
