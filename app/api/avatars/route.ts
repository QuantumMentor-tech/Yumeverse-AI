import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/error";
import { MAX_AVATAR_BYTES, processAvatarBuffer } from "@/lib/images/avatar";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return apiError(401, "UNAUTHORIZED", "Please log in to upload avatars.");
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return apiError(400, "INVALID_FORM", "Invalid upload payload.");
  }

  const file = formData.get("file");
  const rawCharId = formData.get("characterId");
  const characterId =
    typeof rawCharId === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      rawCharId
    )
      ? rawCharId
      : crypto.randomUUID();

  if (!(file instanceof File)) {
    return apiError(400, "MISSING_FILE", "Please select an image file.");
  }

  if (file.size === 0 || file.size > MAX_AVATAR_BYTES) {
    return apiError(
      400,
      "FILE_TOO_LARGE",
      "Avatar must be 2 MB or smaller."
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const inputBuffer = Buffer.from(arrayBuffer);

  let processed: Buffer;
  try {
    processed = await processAvatarBuffer(inputBuffer);
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    if (code === "AVATAR_FORMAT_INVALID") {
      return apiError(
        400,
        "INVALID_FORMAT",
        "Only JPEG, PNG, and WebP images are supported."
      );
    }
    return apiError(
      400,
      "IMAGE_PROCESS_ERROR",
      "Could not process this image. Please try another file."
    );
  }

  const storagePath = `${user.id}/${characterId}.webp`;
  const { error: uploadError } = await supabase.storage
    .from("avatars")
    .upload(storagePath, processed, {
      contentType: "image/webp",
      upsert: true,
    });

  if (uploadError) {
    return apiError(500, "UPLOAD_FAILED", "Failed to upload avatar.");
  }

  const { data: publicData } = supabase.storage
    .from("avatars")
    .getPublicUrl(storagePath);

  // Add cache-busting timestamp query so replacements refresh immediately
  const url = `${publicData.publicUrl}?v=${Date.now()}`;

  return NextResponse.json({
    url,
    path: storagePath,
    characterId,
  });
}
