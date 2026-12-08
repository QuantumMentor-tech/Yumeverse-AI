import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/error";

const uuidSchema = z.string().uuid();
const PAGE_SIZE = 25;

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return apiError(401, "UNAUTHORIZED", "Please log in to continue.");
  }

  const { searchParams } = new URL(request.url);
  const characterId = searchParams.get("characterId");
  const search = (searchParams.get("q") ?? "").trim();
  const page = Math.max(1, Number(searchParams.get("page") ?? "1") || 1);

  if (!characterId || !uuidSchema.safeParse(characterId).success) {
    return apiError(400, "VALIDATION_ERROR", "Valid characterId is required.");
  }

  const offset = (page - 1) * PAGE_SIZE;

  let query = supabase
    .from("memories")
    .select("id, content, type, importance, pinned, created_at, updated_at", {
      count: "exact",
    })
    .eq("user_id", user.id)
    .eq("character_id", characterId)
    .order("pinned", { ascending: false })
    .order("importance", { ascending: false })
    .order("created_at", { ascending: false })
    .range(offset, offset + PAGE_SIZE - 1);

  if (search) {
    query = query.ilike("content", `%${search}%`);
  }

  const [{ data: items, count, error }, { data: stateRow }] = await Promise.all([
    query,
    supabase
      .from("user_character_state")
      .select("memory_enabled, relationship_stage, mood, relationship_note")
      .eq("user_id", user.id)
      .eq("character_id", characterId)
      .maybeSingle(),
  ]);

  if (error) {
    return apiError(500, "DB_ERROR", "Failed to load memories.");
  }

  const total = count ?? 0;

  return NextResponse.json({
    items: items ?? [],
    total,
    hasMore: offset + (items?.length ?? 0) < total,
    state: stateRow ?? {
      memory_enabled: true,
      relationship_stage: "stranger",
      mood: "",
      relationship_note: "",
    },
  });
}

export async function DELETE(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return apiError(401, "UNAUTHORIZED", "Please log in to continue.");
  }

  const { searchParams } = new URL(request.url);
  const all = searchParams.get("all") === "true";
  const characterId = searchParams.get("characterId");

  if (all) {
    await Promise.all([
      supabase.from("memories").delete().eq("user_id", user.id),
      supabase.from("user_character_state").delete().eq("user_id", user.id),
    ]);
    return NextResponse.json({ deleted: true });
  }

  if (!characterId || !uuidSchema.safeParse(characterId).success) {
    return apiError(400, "VALIDATION_ERROR", "Valid characterId is required.");
  }

  await Promise.all([
    supabase
      .from("memories")
      .delete()
      .eq("user_id", user.id)
      .eq("character_id", characterId),
    supabase
      .from("user_character_state")
      .delete()
      .eq("user_id", user.id)
      .eq("character_id", characterId),
  ]);

  return NextResponse.json({ deleted: true });
}
