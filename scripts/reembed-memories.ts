import { createClient } from "@supabase/supabase-js";
import { embedBatch } from "../lib/memory/embeddings";

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY."
    );
  }

  const supabase = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const batchSize = 50;
  let offset = 0;
  let updated = 0;

  while (true) {
    const { data, error } = await supabase
      .from("memories")
      .select("id, content")
      .order("created_at", { ascending: true })
      .range(offset, offset + batchSize - 1);

    if (error) throw new Error(error.message);
    if (!data || data.length === 0) break;

    const vectors = await embedBatch(data.map((row) => row.content));
    for (let i = 0; i < data.length; i++) {
      const row = data[i];
      const vec = vectors[i];
      if (!row || !vec) continue;

      const { error: updateError } = await supabase
        .from("memories")
        .update({ embedding: JSON.stringify(vec) })
        .eq("id", row.id);

      if (updateError) throw new Error(updateError.message);
      updated += 1;
    }

    offset += data.length;
    if (data.length < batchSize) break;
  }

  console.log(`Re-embedded ${updated} memories.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
