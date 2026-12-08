import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/error";
import {
  ageVerificationAdapter,
  getAgeVerificationConfig,
} from "@/lib/safety/ageVerification";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const sig = request.headers.get("x-av-signature");

  if (!ageVerificationAdapter.verifyWebhookSignature(rawBody, sig)) {
    return apiError(401, "INVALID_SIGNATURE", "Invalid webhook signature.");
  }

  let payload: { userId?: string; verified?: boolean };
  try {
    payload = JSON.parse(rawBody) as { userId?: string; verified?: boolean };
  } catch {
    return apiError(400, "INVALID_JSON", "Invalid payload.");
  }

  if (!payload.userId || typeof payload.verified !== "boolean") {
    return apiError(400, "VALIDATION_ERROR", "Missing userId or verified flag.");
  }

  if (payload.verified) {
    const { provider } = getAgeVerificationConfig();
    const admin = createAdminClient();
    await admin
      .from("profiles")
      .update({
        age_verified_at: new Date().toISOString(),
        age_verification_provider: provider,
      })
      .eq("id", payload.userId);
  }

  return NextResponse.json({ received: true });
}
