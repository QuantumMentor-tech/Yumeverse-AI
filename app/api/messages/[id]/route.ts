import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/error";
import { editMessageSchema } from "@/lib/validators/chat";
import { estimateTokens } from "@/lib/llm/promptBuilder";

async function loadOwnedMessage(messageId: string, userId: string) {
  const supabase = await createClient();
  const { data: msg } = await supabase
    .from("messages")
    .select("id, conversation_id, role, content, turn_id, is_selected, created_at")
    .eq("id", messageId)
    .maybeSingle();

  if (!msg) return { supabase, msg: null };

  const { data: conv } = await supabase
    .from("conversations")
    .select("id, user_id")
    .eq("id", msg.conversation_id)
    .maybeSingle();

  if (!conv || conv.user_id !== userId) {
    return { supabase, msg: null };
  }

  return { supabase, msg };
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  const supabaseAuth = await createClient();
  const {
    data: { user },
  } = await supabaseAuth.auth.getUser();

  if (!user) {
    return apiError(401, "UNAUTHORIZED", "Please log in to continue.");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, "INVALID_JSON", "Invalid request body.");
  }

  const parsed = editMessageSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid message content."
    );
  }

  const { supabase, msg } = await loadOwnedMessage(params.id, user.id);
  if (!msg) {
    return apiError(404, "NOT_FOUND", "Message not found.");
  }

  const { data: updated, error: updateError } = await supabase
    .from("messages")
    .update({
      content: parsed.data.content,
      token_estimate: estimateTokens(parsed.data.content),
    })
    .eq("id", msg.id)
    .select("id, conversation_id, role, content, turn_id, is_selected, created_at")
    .single();

  if (updateError || !updated) {
    return apiError(500, "DB_ERROR", "Failed to update message.");
  }

  let deletedLater = false;
  if (msg.role === "user") {
    const { error: deleteLaterError } = await supabase
      .from("messages")
      .delete()
      .eq("conversation_id", msg.conversation_id)
      .gt("created_at", msg.created_at);

    if (!deleteLaterError) {
      deletedLater = true;
    }
  }

  return NextResponse.json({ message: updated, deletedLater });
}

export async function DELETE(
  _request: Request,
  { params }: { params: { id: string } }
) {
  const supabaseAuth = await createClient();
  const {
    data: { user },
  } = await supabaseAuth.auth.getUser();

  if (!user) {
    return apiError(401, "UNAUTHORIZED", "Please log in to continue.");
  }

  const { supabase, msg } = await loadOwnedMessage(params.id, user.id);
  if (!msg) {
    return apiError(404, "NOT_FOUND", "Message not found.");
  }

  const { error } = await supabase
    .from("messages")
    .delete()
    .eq("id", msg.id);

  if (error) {
    return apiError(500, "DB_ERROR", "Failed to delete message.");
  }

  // If the deleted message was selected and other variants exist for this turn, select the latest remaining one
  if (msg.is_selected) {
    const { data: remaining } = await supabase
      .from("messages")
      .select("id")
      .eq("conversation_id", msg.conversation_id)
      .eq("turn_id", msg.turn_id)
      .order("created_at", { ascending: false })
      .limit(1);

    const nextVariant = remaining?.[0];
    if (nextVariant) {
      await supabase
        .from("messages")
        .update({ is_selected: true })
        .eq("id", nextVariant.id);
    }
  }

  return NextResponse.json({ deleted: true });
}
