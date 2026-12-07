import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/error";

export async function PUT(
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

  const { data: target } = await supabase
    .from("messages")
    .select("id, conversation_id, turn_id")
    .eq("id", params.id)
    .maybeSingle();

  if (!target) {
    return apiError(404, "NOT_FOUND", "Message not found.");
  }

  const { data: conv } = await supabase
    .from("conversations")
    .select("id, user_id")
    .eq("id", target.conversation_id)
    .maybeSingle();

  if (!conv || conv.user_id !== user.id) {
    return apiError(404, "NOT_FOUND", "Message not found.");
  }

  await supabase
    .from("messages")
    .update({ is_selected: false })
    .eq("conversation_id", target.conversation_id)
    .eq("turn_id", target.turn_id);

  const { data: selected, error } = await supabase
    .from("messages")
    .update({ is_selected: true })
    .eq("id", target.id)
    .select("id, conversation_id, role, content, turn_id, is_selected, created_at")
    .single();

  if (error || !selected) {
    return apiError(500, "DB_ERROR", "Failed to select variant.");
  }

  return NextResponse.json({ message: selected });
}
