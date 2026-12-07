"use server";

import { createClient } from "@/lib/supabase/server";
import { loginSchema, mapAuthError } from "@/lib/validators/auth";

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
