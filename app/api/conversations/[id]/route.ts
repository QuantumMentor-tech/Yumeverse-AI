import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/error";

export async function DELETE(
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
    .from("conversations")
    .select("id, user_id")
    .eq("id", params.id)
    .maybeSingle();

  if (!existing || existing.user_id !== user.id) {
    return apiError(404, "NOT_FOUND", "Conversation not found.");
  }

  const { error } = await supabase
    .from("conversations")
    .delete()
    .eq("id", params.id)
    .eq("user_id", user.id);

  if (error) {
    return apiError(500, "DB_ERROR", "Failed to delete conversation.");
  }

  return NextResponse.json({ deleted: true });
}
