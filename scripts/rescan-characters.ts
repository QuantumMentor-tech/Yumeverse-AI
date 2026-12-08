import { createClient } from "@supabase/supabase-js";
import { checkCharacterCard } from "../lib/safety/checkCard";
import { filterMemoryCandidate } from "../lib/memory/sensitive";

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error("Missing Supabase env vars.");
  }

  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: characters } = await admin
    .from("characters")
    .select(
      "id, creator_id, name, tagline, age, personality, backstory, speaking_style, greeting, alternate_greetings, scenario, example_dialogues, moderation_status"
    )
    .is("deleted_at", null);

  let hiddenChars = 0;
  for (const ch of characters ?? []) {
    const res = checkCharacterCard({
      name: ch.name,
      tagline: ch.tagline,
      age: ch.age,
      personality: ch.personality ?? "",
      backstory: ch.backstory,
      speaking_style: ch.speaking_style,
      greeting: ch.greeting ?? "",
      alternate_greetings: ch.alternate_greetings ?? [],
      scenario: ch.scenario,
      example_dialogues: ch.example_dialogues ?? [],
    });

    if (!res.allowed && ch.moderation_status === "visible") {
      hiddenChars += 1;
      await admin
        .from("characters")
        .update({ moderation_status: "hidden" })
        .eq("id", ch.id);

      if (ch.creator_id) {
        await admin.from("reports").insert({
          reporter_id: ch.creator_id,
          target_type: "character",
          target_id: ch.id,
          reason: "Automated safety rescan: minor or disallowed content",
          priority: 1,
        });
      }
    }
  }

  const { data: memories } = await admin
    .from("memories")
    .select("id, content");
  let deletedMemories = 0;
  for (const mem of memories ?? []) {
    const verdict = filterMemoryCandidate(mem.content);
    if (!verdict.allowed) {
      deletedMemories += 1;
      await admin.from("memories").delete().eq("id", mem.id);
    }
  }

  console.log(
    `Rescan complete. Hidden characters: ${hiddenChars}. Removed memories: ${deletedMemories}.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
