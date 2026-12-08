import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { ExampleDialogue, GenreSlug } from "@/lib/characters/schemas";
import { AppShell } from "@/components/features/app-shell";
import { CharacterForm } from "@/components/features/character-form";

export const dynamic = "force-dynamic";

export default async function EditCharacterPage({
  params,
}: {
  params: { id: string };
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?returnTo=/character/${params.id}/edit`);
  }

  const { data: character } = await supabase
    .from("characters")
    .select(
      "id, creator_id, is_official, deleted_at, name, tagline, avatar_url, age, genres, visibility, content_rating, personality, backstory, speaking_style, greeting, alternate_greetings, scenario, example_dialogues"
    )
    .eq("id", params.id)
    .maybeSingle();

  if (
    !character ||
    character.deleted_at ||
    character.is_official ||
    character.creator_id !== user.id
  ) {
    notFound();
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl px-4 py-8">
        <CharacterForm
          mode="edit"
          initialData={{
            id: character.id,
            name: character.name,
            tagline: character.tagline ?? "",
            avatar_url: character.avatar_url ?? null,
            age: character.age,
            genres: (character.genres ?? ["fantasy"]) as GenreSlug[],
            visibility: character.visibility as "public" | "private",
            content_rating: character.content_rating as "general" | "mature",
            personality: character.personality ?? "",
            backstory: character.backstory ?? "",
            speaking_style: character.speaking_style ?? "",
            greeting: character.greeting ?? "",
            alternate_greetings: (character.alternate_greetings ?? []) as string[],
            scenario: character.scenario ?? "",
            example_dialogues: (character.example_dialogues ??
              []) as ExampleDialogue[],
          }}
        />
      </div>
    </AppShell>
  );
}
