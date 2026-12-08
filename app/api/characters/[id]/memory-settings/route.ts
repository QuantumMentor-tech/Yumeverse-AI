import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/error";

const toggleSchema = z.object({
  memoryEnabled: z.boolean(),
});

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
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

  const parsed = toggleSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Invalid memory setting.");
  }

  const { error } = await supabase.from("user_character_state").upsert(
    {
      user_id: user.id,
      character_id: params.id,
      memory_enabled: parsed.data.memoryEnabled,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,character_id" }
  );

  if (error) {
    return apiError(500, "DB_ERROR", "Failed to update memory settings.");
  }

  return NextResponse.json({ memoryEnabled: parsed.data.memoryEnabled });
}
