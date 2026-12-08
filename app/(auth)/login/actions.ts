"use server";

import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { InMemorySlidingWindowLimiter } from "@/lib/rate-limit";
import { loginSchema, mapAuthError } from "@/lib/validators/auth";

const loginIpLimiter = new InMemorySlidingWindowLimiter(20, 15 * 60_000);

export interface LoginActionResult {
  success: boolean;
  redirectTo?: string;
  fieldErrors?: Partial<Record<"email" | "password", string>>;
  formError?: string;
}

export async function loginAction(input: {
  email: string;
  password: string;
  returnTo?: string;
}): Promise<LoginActionResult> {
  const reqHeaders = headers();
  const ip = reqHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const rate = await loginIpLimiter.check(ip);
  if (!rate.allowed) {
    return {
      success: false,
      formError: `Too many login attempts. Please wait ${rate.retryAfterSeconds}s.`,
    };
  }

  const parsed = loginSchema.safeParse({
    email: input.email,
    password: input.password,
  });

  if (!parsed.success) {
    const fieldErrors: LoginActionResult["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as keyof NonNullable<
        LoginActionResult["fieldErrors"]
      >;
      if (key && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return { success: false, fieldErrors };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    });

    if (error || !data.user) {
      return {
        success: false,
        formError: mapAuthError(error?.message ?? "Invalid login credentials"),
      };
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("birthdate")
      .eq("id", data.user.id)
      .maybeSingle();

    const safeReturnTo =
      input.returnTo && input.returnTo.startsWith("/") && !input.returnTo.startsWith("//")
        ? input.returnTo
        : "/";

    return {
      success: true,
      redirectTo: profile?.birthdate ? safeReturnTo : "/onboarding",
    };
  } catch {
    return {
      success: false,
      formError: "Network error. Please check your connection and try again.",
    };
  }
}
