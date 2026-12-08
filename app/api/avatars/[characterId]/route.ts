import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/error";

export async function DELETE(
  _request: Request,
  { params }: { params: { characterId: string } }
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return apiError(401, "UNAUTHORIZED", "Please log in to continue.");
  }

  const storagePath = `${user.id}/${params.characterId}.webp`;
  const { error } = await supabase.storage
    .from("avatars")
    .remove([storagePath]);

  if (error) {
    return apiError(500, "DELETE_FAILED", "Failed to remove avatar.");
  }

  return NextResponse.json({ deleted: true });
}
