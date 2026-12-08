import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/error";
import { characterInputSchema } from "@/lib/characters/schemas";
import { invalidateCharacterCache } from "@/lib/characters/cache";
import { checkCharacterCard } from "@/lib/safety/checkCard";

const visibilityPatchSchema = z.object({
  visibility: z.enum(["public", "private"]),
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

  const { data: existing } = await supabase
    .from("characters")
    .select("id, creator_id, is_official, deleted_at")
    .eq("id", params.id)
    .maybeSingle();

  if (
    !existing ||
    existing.deleted_at ||
    existing.is_official ||
    existing.creator_id !== user.id
  ) {
    return apiError(404, "NOT_FOUND", "Character not found.");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, "INVALID_JSON", "Invalid request body.");
  }

  // Allow quick visibility toggle from /my-characters
  if (
    body &&
    typeof body === "object" &&
    Object.keys(body).length === 1 &&
    "visibility" in body
  ) {
    const visParsed = visibilityPatchSchema.safeParse(body);
    if (!visParsed.success) {
      return apiError(400, "VALIDATION_ERROR", "Invalid visibility.");
    }
    const { data: updated, error } = await supabase
      .from("characters")
      .update({ visibility: visParsed.data.visibility })
      .eq("id", params.id)
      .eq("creator_id", user.id)
      .select("id, visibility")
      .single();

    if (error || !updated) {
      return apiError(500, "DB_ERROR", "Failed to update visibility.");
    }
    await invalidateCharacterCache(params.id);
    return NextResponse.json({ character: updated });
  }

  const parsed = characterInputSchema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: first?.message ?? "Invalid character data.",
          field: first?.path.join("."),
        },
      },
      { status: 400 }
    );
  }

  const safety = checkCharacterCard(parsed.data);
  if (!safety.allowed) {
    return NextResponse.json(
      {
        error: {
          code: "SAFETY_BLOCKED",
          message:
            safety.message ?? "Character card violates platform safety rules.",
          field: safety.field,
        },
      },
      { status: 422 }
    );
  }

  const { data: updated, error } = await supabase
    .from("characters")
    .update({
      name: parsed.data.name,
      tagline: parsed.data.tagline || null,
      avatar_url: parsed.data.avatar_url || null,
      age: parsed.data.age,
      genres: parsed.data.genres,
      visibility: parsed.data.visibility,
      content_rating: parsed.data.content_rating,
      personality: parsed.data.personality,
      backstory: parsed.data.backstory || null,
      speaking_style: parsed.data.speaking_style || null,
      greeting: parsed.data.greeting,
      alternate_greetings: parsed.data.alternate_greetings,
      scenario: parsed.data.scenario || null,
      example_dialogues: parsed.data.example_dialogues,
    })
    .eq("id", params.id)
    .eq("creator_id", user.id)
    .select("id, name, visibility, content_rating")
    .single();

  if (error || !updated) {
    return apiError(500, "DB_ERROR", "Failed to update character.");
  }

  await invalidateCharacterCache(params.id);
  return NextResponse.json({ character: updated });
}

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
    .from("characters")
    .select("id, creator_id, is_official, deleted_at")
    .eq("id", params.id)
    .maybeSingle();

  if (
    !existing ||
    existing.deleted_at ||
    existing.is_official ||
    existing.creator_id !== user.id
  ) {
    return apiError(404, "NOT_FOUND", "Character not found.");
  }

  const { error } = await supabase
    .from("characters")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", params.id)
    .eq("creator_id", user.id);

  if (error) {
    return apiError(500, "DB_ERROR", "Failed to delete character.");
  }

  // Clean up avatar file in Storage if one exists
  await supabase.storage
    .from("avatars")
    .remove([`${user.id}/${params.id}.webp`])
    .catch(() => null);

  await invalidateCharacterCache(params.id);
  return NextResponse.json({ deleted: true });
}
