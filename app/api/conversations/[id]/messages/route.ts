import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/error";

export async function GET(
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

  const { data: conversation } = await supabase
    .from("conversations")
    .select("id, user_id")
    .eq("id", params.id)
    .maybeSingle();

  if (!conversation || conversation.user_id !== user.id) {
    return apiError(404, "NOT_FOUND", "Conversation not found.");
  }

  const { searchParams } = new URL(request.url);
  const cursor = searchParams.get("cursor");
  const limitParam = Number(searchParams.get("limit") ?? "50");
  const limit = Number.isFinite(limitParam)
    ? Math.min(Math.max(limitParam, 1), 50)
    : 50;

  // Fetch selected variants newest-first for pagination, then reverse to chronological
  let query = supabase
    .from("messages")
    .select(
      "id, conversation_id, role, content, turn_id, is_selected, token_estimate, metadata, created_at"
    )
    .eq("conversation_id", params.id)
    .eq("is_selected", true)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit + 1);

  if (cursor) {
    const [createdAt, id] = cursor.split("|");
    if (createdAt && id) {
      query = query.or(
        `created_at.lt.${createdAt},and(created_at.eq.${createdAt},id.lt.${id})`
      );
    }
  }

  const { data: selectedRows, error } = await query;
  if (error) {
    return apiError(500, "DB_ERROR", "Failed to load messages.");
  }

  const rows = selectedRows ?? [];
  const hasMore = rows.length > limit;
  const pageNewestFirst = hasMore ? rows.slice(0, limit) : rows;
  const oldestInPage = pageNewestFirst[pageNewestFirst.length - 1];
  const nextCursor =
    hasMore && oldestInPage
      ? `${oldestInPage.created_at}|${oldestInPage.id}`
      : null;

  const turnIds = Array.from(new Set(pageNewestFirst.map((m) => m.turn_id)));
  const variantsByTurn = new Map<
    string,
    { id: string; content: string; is_selected: boolean; created_at: string }[]
  >();

  if (turnIds.length > 0) {
    const { data: allVariants } = await supabase
      .from("messages")
      .select("id, turn_id, content, is_selected, created_at")
      .eq("conversation_id", params.id)
      .in("turn_id", turnIds)
      .order("created_at", { ascending: true });

    for (const v of allVariants ?? []) {
      const list = variantsByTurn.get(v.turn_id) ?? [];
      list.push({
        id: v.id,
        content: v.content,
        is_selected: v.is_selected,
        created_at: v.created_at,
      });
      variantsByTurn.set(v.turn_id, list);
    }
  }

  const items = pageNewestFirst.reverse().map((msg) => {
    const variants = variantsByTurn.get(msg.turn_id) ?? [];
    const variantIndex = Math.max(
      0,
      variants.findIndex((v) => v.id === msg.id)
    );
    return {
      ...msg,
      variantCount: Math.max(1, variants.length),
      variantIndex,
      variants,
    };
  });

  return NextResponse.json({ items, nextCursor, hasMore });
}
