"use server";

import { createClient } from "@/lib/supabase/server";
import { mapAuthError, onboardingSchema } from "@/lib/validators/auth";

export interface OnboardingActionResult {
  success: boolean;
  fieldErrors?: Partial<Record<"birthdate" | "displayName", string>>;
  formError?: string;
}

export async function completeOnboardingAction(input: {
  birthdate: string;
  displayName?: string;
}): Promise<OnboardingActionResult> {
  const parsed = onboardingSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: OnboardingActionResult["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as keyof NonNullable<
        OnboardingActionResult["fieldErrors"]
      >;
      if (key && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return { success: false, fieldErrors };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return {
        success: false,
        formError: "Your session expired. Please log in again.",
      };
    }

    const updatePayload: { birthdate: string; display_name?: string } = {
      birthdate: parsed.data.birthdate,
    };

    if (parsed.data.displayName && parsed.data.displayName.trim().length >= 2) {
      updatePayload.display_name = parsed.data.displayName.trim();
    }

    const { error } = await supabase
      .from("profiles")
      .update(updatePayload)
      .eq("id", user.id);

    if (error) {
      return { success: false, formError: mapAuthError(error.message) };
    }

    return { success: true };
  } catch {
    return {
      success: false,
      formError: "Network error. Please check your connection and try again.",
    };
  }
}
