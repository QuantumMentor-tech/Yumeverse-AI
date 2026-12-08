import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/error";
import { ageVerificationAdapter } from "@/lib/safety/ageVerification";

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return apiError(401, "UNAUTHORIZED", "Please log in to continue.");
  }

  try {
    const result = await ageVerificationAdapter.startVerification(user.id);
    return NextResponse.json(result);
  } catch {
    return apiError(
      503,
      "PROVIDER_UNAVAILABLE",
      "Age verification provider is not configured."
    );
  }
}
