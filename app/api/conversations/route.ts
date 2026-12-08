import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/error";
import { createConversationSchema } from "@/lib/validators/chat";
import { estimateTokens } from "@/lib/llm/promptBuilder";
import { getContentPolicy } from "@/lib/safety/policy";

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return apiError(401, "UNAUTHORIZED", "Please log in to continue.");
  }

  const policy = await getContentPolicy(user.id);
  if (policy.status !== "active") {
    return apiError(
      403,
      "ACCOUNT_RESTRICTED",
      "Your account is currently restricted."
    );
  }

  const { searchParams } = new URL(request.url);
  const cursor = searchParams.get("cursor");
  const limitParam = Number(searchParams.get("limit") ?? "20");
  const limit = Number.isFinite(limitParam)
    ? Math.min(Math.max(limitParam, 1), 50)
    : 20;

  let query = supabase
    .from("conversations")
    .select(
      "id, character_id, title, updated_at, created_at, characters(id, name, avatar_url)"
    )
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit + 1);

  if (cursor) {
    const [updatedAt, id] = cursor.split("|");
    if (updatedAt && id) {
      query = query.or(
        `updated_at.lt.${updatedAt},and(updated_at.eq.${updatedAt},id.lt.${id})`
      );
    }
  }

  const { data, error } = await query;
  if (error) {
    return apiError(500, "DB_ERROR", "Failed to load conversations.");
  }

  const rows = data ?? [];
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  const last = items[items.length - 1];
  const nextCursor =
    hasMore && last ? `${last.updated_at}|${last.id}` : null;

  return NextResponse.json({ items, nextCursor, hasMore });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return apiError(401, "UNAUTHORIZED", "Please log in to continue.");
  }

  const policy = await getContentPolicy(user.id);
  if (policy.status !== "active") {
    return apiError(
      403,
      "ACCOUNT_RESTRICTED",
      "Your account is currently restricted."
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, "INVALID_JSON", "Invalid request body.");
  }

  const parsed = createConversationSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid character ID."
    );
  }

  const { data: character, error: charError } = await supabase
    .from("characters")
    .select("id, name, greeting, alternate_greetings, content_rating, moderation_status")
    .eq("id", parsed.data.characterId)
    .is("deleted_at", null)
    .maybeSingle();

  if (charError || !character || character.moderation_status !== "visible") {
    return apiError(404, "NOT_FOUND", "Character not found.");
  }

  if (character.content_rating === "mature" && !policy.canViewMature) {
    return apiError(
      403,
      "MATURE_LOCKED",
      "Turn on mature mode in Settings to chat with this character."
    );
  }

  const { data: conversation, error: convError } = await supabase
    .from("conversations")
    .insert({
      user_id: user.id,
      character_id: character.id,
      title: `Chat with ${character.name}`,
    })
    .select("id, user_id, character_id, title, summary, created_at, updated_at")
    .single();

  if (convError || !conversation) {
    return apiError(500, "DB_ERROR", "Failed to create conversation.");
  }

  const greetingIndex =
    body &&
    typeof body === "object" &&
    "greetingIndex" in body &&
    typeof (body as { greetingIndex?: unknown }).greetingIndex === "number"
      ? (body as { greetingIndex: number }).greetingIndex
      : 0;

  const alternates = (character.alternate_greetings ?? []) as string[];
  const chosenGreeting =
    greetingIndex > 0 && alternates[greetingIndex - 1]
      ? alternates[greetingIndex - 1]
      : character.greeting;

  if (chosenGreeting && chosenGreeting.trim().length > 0) {
    const greetingText = chosenGreeting.trim();
    await supabase.from("messages").insert({
      conversation_id: conversation.id,
      role: "assistant",
      content: greetingText,
      turn_id: crypto.randomUUID(),
      is_selected: true,
      token_estimate: estimateTokens(greetingText),
    });
  }

  return NextResponse.json({ conversation }, { status: 201 });
}
