import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/error";

const deleteSchema = z.object({
  confirm: z.literal("DELETE"),
  anonymizePublicCharacters: z.boolean().optional().default(false),
});

export async function POST(request: Request) {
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

  const parsed = deleteSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Type DELETE to confirm.");
  }

  const admin = createAdminClient();

  if (parsed.data.anonymizePublicCharacters) {
    await admin
      .from("characters")
      .update({ creator_id: null })
      .eq("creator_id", user.id)
      .eq("visibility", "public")
      .is("deleted_at", null);
  } else {
    await admin
      .from("characters")
      .delete()
      .eq("creator_id", user.id);
  }

  // Delete user avatars
  const { data: avatarFiles } = await admin.storage
    .from("avatars")
    .list(user.id);
  if (avatarFiles && avatarFiles.length > 0) {
    await admin.storage
      .from("avatars")
      .remove(avatarFiles.map((f) => `${user.id}/${f.name}`));
  }

  // Deleting auth.users cascades profiles, conversations, messages, memories, state
  await admin.auth.admin.deleteUser(user.id);
  await supabase.auth.signOut();

  return NextResponse.json({ deleted: true });
}
