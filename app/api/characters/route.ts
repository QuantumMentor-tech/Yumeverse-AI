import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/error";
import { characterInputSchema } from "@/lib/characters/schemas";
import { invalidateCharacterCache } from "@/lib/characters/cache";
import { checkCharacterCard } from "@/lib/safety/checkCard";
import { getKillSwitches } from "@/lib/ops/kill-switches";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return apiError(401, "UNAUTHORIZED", "Please log in to continue.");
  }

  const { data, error } = await supabase
    .from("characters")
    .select(
      "id, name, tagline, avatar_url, genres, visibility, content_rating, chat_count, created_at, updated_at"
    )
    .eq("creator_id", user.id)
    .is("deleted_at", null)
    .order("updated_at", { ascending: false });

  if (error) {
    return apiError(500, "DB_ERROR", "Failed to load your characters.");
  }

  return NextResponse.json({ items: data ?? [] });
}

export async function POST(request: Request) {
  const switches = await getKillSwitches();
  if (switches.character_creation_disabled) {
    return apiError(
      503,
      "CREATION_DISABLED",
      "Character creation is temporarily paused. Please try again later."
    );
  }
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

  const rawId =
    body &&
    typeof body === "object" &&
    "id" in body &&
    typeof (body as { id?: unknown }).id === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      (body as { id: string }).id
    )
      ? (body as { id: string }).id
      : undefined;

  const insertPayload = {
    ...(rawId ? { id: rawId } : {}),
    creator_id: user.id,
    is_official: false,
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
  };

  const { data: created, error } = await supabase
    .from("characters")
    .insert(insertPayload)
    .select("id, name, visibility, content_rating")
    .single();

  if (error || !created) {
    return apiError(500, "DB_ERROR", "Failed to create character.");
  }

  await invalidateCharacterCache(created.id);
  return NextResponse.json({ character: created }, { status: 201 });
}
