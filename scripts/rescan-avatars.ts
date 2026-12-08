import { createClient } from "@supabase/supabase-js";
import { scanImage } from "../lib/safety/image";

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error("Missing Supabase env vars.");
  }

  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: folders } = await admin.storage.from("avatars").list();
  let scanned = 0;
  let flagged = 0;

  for (const folder of folders ?? []) {
    const { data: files } = await admin.storage
      .from("avatars")
      .list(folder.name);
    for (const file of files ?? []) {
      const path = `${folder.name}/${file.name}`;
      const { data: blob } = await admin.storage
        .from("avatars")
        .download(path);
      if (!blob) continue;

      const buffer = Buffer.from(await blob.arrayBuffer());
      const res = await scanImage(buffer);
      scanned += 1;

      if (res.verdict !== "approved") {
        flagged += 1;
        await admin.from("image_scans").insert({
          owner_id: folder.name,
          storage_path: path,
          status: res.verdict === "hash_match" ? "rejected" : res.verdict,
          categories: res.categories,
          provider: res.provider,
        });
      }
    }
  }

  console.log(`Rescanned ${scanned} avatars. Flagged: ${flagged}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
