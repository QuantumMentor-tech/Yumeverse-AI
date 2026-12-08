"use server";

import { headers } from "next/headers";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { adultModeSchema } from "@/lib/validators/chat";
import {
  getContentPolicy,
  getLegalVersions,
  logLegalAcceptance,
} from "@/lib/safety/policy";
import { requiresRegionalAgeVerification } from "@/lib/safety/ageVerification";

export async function updateAdultModeAction(input: {
  adultMode: boolean;
}): Promise<{ success: boolean; adultMode?: boolean; error?: string }> {
  const parsed = adultModeSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Invalid setting value." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Please log in again." };
  }

  const policy = await getContentPolicy(user.id);
  if (policy.status !== "active") {
    return { success: false, error: "Account is restricted." };
  }

  const admin = createAdminClient();

  if (parsed.data.adultMode) {
    if (!policy.isAdultByBirthdate) {
      return {
        success: false,
        error: "Yumeverse mature mode requires verified 18+ age.",
      };
    }

    const reqHeaders = headers();
    const country =
      reqHeaders.get("x-vercel-ip-country") ??
      reqHeaders.get("cf-ipcountry") ??
      null;

    if (requiresRegionalAgeVerification(country) && !policy.ageVerified) {
      return {
        success: false,
        error:
          "Additional regional age verification is required before enabling mature mode.",
      };
    }

    const now = new Date().toISOString();
    const { error } = await admin
      .from("profiles")
      .update({
        adult_mode: true,
        adult_mode_confirmed_at: now,
      })
      .eq("id", user.id);

    if (error) {
      return { success: false, error: "Failed to save preference." };
    }

    const { termsVersion } = getLegalVersions();
    const ip =
      reqHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
    await logLegalAcceptance({
      userId: user.id,
      document: "adult_mode",
      version: termsVersion,
      ip,
    });

    return { success: true, adultMode: true };
  }

  const { error } = await admin
    .from("profiles")
    .update({ adult_mode: false })
    .eq("id", user.id);

  if (error) {
    return { success: false, error: "Failed to save preference." };
  }

  return { success: true, adultMode: false };
}
