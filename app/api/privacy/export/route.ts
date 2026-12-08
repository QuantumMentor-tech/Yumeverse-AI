import { NextResponse } from "next/server";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/error";
import { InMemorySlidingWindowLimiter } from "@/lib/rate-limit";

const exportLimiter = new InMemorySlidingWindowLimiter(1, 24 * 60 * 60_000);

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return apiError(401, "UNAUTHORIZED", "Please log in to export data.");
  }

  const rate = await exportLimiter.check(user.id);
  if (!rate.allowed) {
    return apiError(
      429,
      "RATE_LIMITED",
      "You can request one data export per day."
    );
  }

  const admin = createAdminClient();
  const { data: reqRow } = await admin
    .from("data_requests")
    .insert({ user_id: user.id, kind: "export", status: "pending" })
    .select("id")
    .single();

  const [
    { data: profile },
    { data: characters },
    { data: conversations },
    { data: memories },
    { data: state },
  ] = await Promise.all([
    admin
      .from("profiles")
      .select("id, display_name, birthdate, adult_mode, created_at")
      .eq("id", user.id)
      .maybeSingle(),
    admin.from("characters").select("*").eq("creator_id", user.id),
    admin.from("conversations").select("*").eq("user_id", user.id),
    admin
      .from("memories")
      .select("id, character_id, content, type, importance, pinned, created_at")
      .eq("user_id", user.id),
    admin.from("user_character_state").select("*").eq("user_id", user.id),
  ]);

  const convIds = (conversations ?? []).map((c) => c.id);
  const { data: messages } =
    convIds.length > 0
      ? await admin
          .from("messages")
          .select("id, conversation_id, role, content, created_at")
          .in("conversation_id", convIds)
      : { data: [] };

  const exportPayload = JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      profile,
      characters: characters ?? [],
      conversations: conversations ?? [],
      messages: messages ?? [],
      memories: memories ?? [],
      relationshipState: state ?? [],
    },
    null,
    2
  );

  const exportPath = `${user.id}/export-${Date.now()}.json`;
  const { error: uploadErr } = await admin.storage
    .from("data-exports")
    .upload(exportPath, Buffer.from(exportPayload, "utf8"), {
      contentType: "application/json",
      upsert: true,
    });

  let signedUrl: string | null = null;
  if (!uploadErr) {
    const { data: signed } = await admin.storage
      .from("data-exports")
      .createSignedUrl(exportPath, 600);
    signedUrl = signed?.signedUrl ?? null;
  }

  await admin
    .from("data_requests")
    .update({ status: "completed", completed_at: new Date().toISOString() })
    .eq("id", reqRow?.id ?? "");

  return NextResponse.json({
    signedUrl,
    inlineJson: signedUrl ? undefined : exportPayload,
  });
}
