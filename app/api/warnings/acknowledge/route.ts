import { NextResponse } from "next/server";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/error";

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return apiError(401, "UNAUTHORIZED", "Unauthorized.");
  }

  const admin = createAdminClient();
  await admin
    .from("profiles")
    .update({ warning_message: null })
    .eq("id", user.id);

  return NextResponse.json({ acknowledged: true });
}
