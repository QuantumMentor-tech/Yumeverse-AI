"use server";

import { headers } from "next/headers";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { InMemorySlidingWindowLimiter } from "@/lib/rate-limit";
import { isDisposableEmail } from "@/lib/safety/email";
import { getLegalVersions, logLegalAcceptance } from "@/lib/safety/policy";
import { mapAuthError, signupSchema } from "@/lib/validators/auth";
import { getKillSwitches } from "@/lib/ops/kill-switches";
import { verifyAndConsumeInviteCode } from "@/lib/ops/invite-codes";
import { copy } from "@/lib/copy";

const signupIpLimiter = new InMemorySlidingWindowLimiter(10, 15 * 60_000);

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
  inviteCode?: string;
}): Promise<SignupActionResult> {
  const switches = await getKillSwitches();
  if (switches.signups_disabled) {
    return {
      success: false,
      formError: copy.errors.signupsDisabled,
    };
  }
  if (switches.invite_only) {
    const valid = await verifyAndConsumeInviteCode(input.inviteCode ?? "");
    if (!valid) {
      return {
        success: false,
        formError: input.inviteCode?.trim()
          ? copy.errors.invalidInvite
          : copy.errors.inviteRequired,
      };
    }
  }
  const reqHeaders = headers();
  const ip = reqHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const rate = await signupIpLimiter.check(ip);
  if (!rate.allowed) {
    return {
      success: false,
      formError: `Too many signup attempts. Please wait ${rate.retryAfterSeconds}s.`,
    };
  }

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

  if (isDisposableEmail(parsed.data.email)) {
    return {
      success: false,
      fieldErrors: {
        email: "Disposable email addresses are not allowed.",
      },
    };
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

    if (data.user) {
      const { termsVersion, privacyVersion } = getLegalVersions();
      const admin = createAdminClient();
      await admin
        .from("profiles")
        .update({
          terms_version_accepted: termsVersion,
          terms_accepted_at: new Date().toISOString(),
        })
        .eq("id", data.user.id);

      await Promise.all([
        logLegalAcceptance({
          userId: data.user.id,
          document: "terms",
          version: termsVersion,
          ip,
        }),
        logLegalAcceptance({
          userId: data.user.id,
          document: "privacy",
          version: privacyVersion,
          ip,
        }),
      ]);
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
