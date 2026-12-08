"use server";

import { headers } from "next/headers";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { getLegalVersions, logLegalAcceptance } from "@/lib/safety/policy";

export async function acceptLegalUpdatesAction(): Promise<{
  success: boolean;
  error?: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Please log in again." };
  }

  const { termsVersion, privacyVersion } = getLegalVersions();
  const reqHeaders = headers();
  const ip = reqHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;

  const admin = createAdminClient();
  const { error } = await admin
    .from("profiles")
    .update({
      terms_version_accepted: termsVersion,
      terms_accepted_at: new Date().toISOString(),
    })
    .eq("id", user.id);

  if (error) {
    return { success: false, error: "Failed to save acceptance." };
  }

  await Promise.all([
    logLegalAcceptance({
      userId: user.id,
      document: "terms",
      version: termsVersion,
      ip,
    }),
    logLegalAcceptance({
      userId: user.id,
      document: "privacy",
      version: privacyVersion,
      ip,
    }),
  ]);

  return { success: true };
}
