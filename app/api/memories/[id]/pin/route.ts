import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/error";

const MAX_PINNED_PER_CHARACTER = 10;

export async function POST(
  _request: Request,
  { params }: { params: { id: string } }
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return apiError(401, "UNAUTHORIZED", "Please log in to continue.");
  }

  const { data: existing } = await supabase
    .from("memories")
    .select("id, user_id, character_id, pinned")
    .eq("id", params.id)
    .maybeSingle();

  if (!existing || existing.user_id !== user.id) {
    return apiError(404, "NOT_FOUND", "Memory not found.");
  }

  const nextPinned = !existing.pinned;

  if (nextPinned) {
    const { count } = await supabase
      .from("memories")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("character_id", existing.character_id)
      .eq("pinned", true);

    if ((count ?? 0) >= MAX_PINNED_PER_CHARACTER) {
      return apiError(
        400,
        "PIN_LIMIT",
        "Maximum of 10 pinned memories per character."
      );
    }
  }

  const { data: updated, error } = await supabase
    .from("memories")
    .update({ pinned: nextPinned, updated_at: new Date().toISOString() })
    .eq("id", params.id)
    .eq("user_id", user.id)
    .select("id, pinned")
    .single();

  if (error || !updated) {
    return apiError(500, "DB_ERROR", "Failed to update pin status.");
  }

  return NextResponse.json({ memory: updated });
}
