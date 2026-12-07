"use server";

import { createClient } from "@/lib/supabase/server";
import { mapAuthError, signupSchema } from "@/lib/validators/auth";

export interface SignupActionResult {
  success: boolean;
  message?: string;
  fieldErrors?: Partial<
    Record<"email" | "password" | "displayName" | "birthdate", string>
  >;
  formError?: string;
}

export async function signupAction(input: {
  email: string;
  password: string;
  displayName: string;
  birthdate: string;
}): Promise<SignupActionResult> {
  const parsed = signupSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: SignupActionResult["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as keyof NonNullable<
        SignupActionResult["fieldErrors"]
      >;
      if (key && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return { success: false, fieldErrors };
  }

  try {
    const supabase = await createClient();
    const siteUrl =
      process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

    const { data, error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        emailRedirectTo: `${siteUrl}/auth/callback`,
        data: {
          display_name: parsed.data.displayName,
          birthdate: parsed.data.birthdate,
        },
      },
    });

    if (error) {
      return { success: false, formError: mapAuthError(error.message) };
    }

    // Supabase returns a user with empty identities when email already exists
    // and email confirmation is enabled.
    if (data.user && data.user.identities?.length === 0) {
      return {
        success: false,
        formError:
          "An account with this email already exists. Try logging in instead.",
      };
    }

    const isDev = process.env.NODE_ENV !== "production";
    const message = isDev
      ? "Account created! Check your confirmation email (in local dev, open Inbucket at http://127.0.0.1:54324)."
      : "Account created! Please check your email to confirm your account before logging in.";

    return { success: true, message };
  } catch {
    return {
      success: false,
      formError: "Network error. Please check your connection and try again.",
    };
  }
}
