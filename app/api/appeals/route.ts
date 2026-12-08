import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/error";

const appealSchema = z.object({
  moderationActionId: z.string().uuid().optional().nullable(),
  reason: z
    .string()
    .trim()
    .min(10, "Please explain your appeal (at least 10 characters).")
    .max(1000, "Appeal must be 1000 characters or fewer."),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return apiError(401, "UNAUTHORIZED", "Please log in to continue.");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, "INVALID_JSON", "Invalid request body.");
  }

  const parsed = appealSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid appeal."
    );
  }

  const { data, error } = await supabase
    .from("appeals")
    .insert({
      user_id: user.id,
      moderation_action_id: parsed.data.moderationActionId ?? null,
      reason: parsed.data.reason,
    })
    .select("id, status, created_at")
    .single();

  if (error || !data) {
    return apiError(500, "DB_ERROR", "Failed to submit appeal.");
  }

  return NextResponse.json({ appeal: data }, { status: 201 });
}
