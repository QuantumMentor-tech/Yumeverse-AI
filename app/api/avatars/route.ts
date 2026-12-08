import { NextResponse } from "next/server";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/error";
import { MAX_AVATAR_BYTES, processAvatarBuffer } from "@/lib/images/avatar";
import { scanImage } from "@/lib/safety/image";
import { getContentPolicy } from "@/lib/safety/policy";
import { getKillSwitches } from "@/lib/ops/kill-switches";

export async function POST(request: Request) {
  const switches = await getKillSwitches();
  if (switches.image_uploads_disabled) {
    return apiError(
      503,
      "UPLOADS_DISABLED",
      "Image uploads are temporarily paused. Please try again later."
    );
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return apiError(401, "UNAUTHORIZED", "Please log in to upload avatars.");
  }

  const policy = await getContentPolicy(user.id);
  if (policy.status !== "active") {
    return apiError(403, "ACCOUNT_RESTRICTED", "Account is restricted.");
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
    return apiError(400, "FILE_TOO_LARGE", "Avatar must be 2 MB or smaller.");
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

  const admin = createAdminClient();
  const pendingPath = `${user.id}/${characterId}.webp`;

  // 1. Upload to private quarantine bucket
  const { error: pendingErr } = await admin.storage
    .from("avatars-pending")
    .upload(pendingPath, processed, {
      contentType: "image/webp",
      upsert: true,
    });

  if (pendingErr) {
    return apiError(500, "UPLOAD_FAILED", "Failed to upload avatar.");
  }

  // 2. Record pending image_scan
  const { data: scanRow } = await admin
    .from("image_scans")
    .insert({
      owner_id: user.id,
      storage_path: pendingPath,
      status: "pending",
      provider: "pending",
    })
    .select("id")
    .single();

  // 3. Run hash match + content moderation scan
  const scan = await scanImage(processed);

  if (scan.verdict === "hash_match") {
    // Keep quarantined file intact, suspend user, create escalation (IDs/timestamps only)
    await Promise.all([
      admin
        .from("image_scans")
        .update({
          status: "rejected",
          categories: scan.categories,
          provider: scan.provider,
        })
        .eq("id", scanRow?.id ?? ""),
      admin
        .from("profiles")
        .update({
          status: "suspended",
          status_reason: "Safety review required",
        })
        .eq("id", user.id),
      admin.from("escalations").insert({
        kind: "csam_hash_match",
        reference_type: "image_scan",
        reference_id: scanRow?.id ?? pendingPath,
        owner_id: user.id,
        status: "open",
      }),
    ]);

    return apiError(
      403,
      "UPLOAD_BLOCKED",
      "This upload was blocked by safety checks."
    );
  }

  if (scan.verdict === "rejected") {
    await Promise.all([
      admin.storage.from("avatars-pending").remove([pendingPath]),
      admin
        .from("image_scans")
        .update({
          status: "rejected",
          categories: scan.categories,
          provider: scan.provider,
        })
        .eq("id", scanRow?.id ?? ""),
    ]);

    return apiError(
      422,
      "IMAGE_REJECTED",
      "This image cannot be used as an avatar."
    );
  }

  if (scan.verdict === "needs_review") {
    await admin
      .from("image_scans")
      .update({
        status: "needs_review",
        categories: scan.categories,
        provider: scan.provider,
      })
      .eq("id", scanRow?.id ?? "");

    return NextResponse.json({
      url: null,
      status: "needs_review",
      characterId,
      message: "Avatar is under review. Using placeholder until approved.",
    });
  }

  // 4. Approved: copy to public avatars bucket and clean up pending
  const { error: pubErr } = await admin.storage
    .from("avatars")
    .upload(pendingPath, processed, {
      contentType: "image/webp",
      upsert: true,
    });

  if (pubErr) {
    return apiError(500, "UPLOAD_FAILED", "Failed to publish avatar.");
  }

  await Promise.all([
    admin.storage.from("avatars-pending").remove([pendingPath]),
    admin
      .from("image_scans")
      .update({
        status: "approved",
        categories: scan.categories,
        provider: scan.provider,
      })
      .eq("id", scanRow?.id ?? ""),
  ]);

  const { data: publicData } = admin.storage
    .from("avatars")
    .getPublicUrl(pendingPath);

  return NextResponse.json({
    url: `${publicData.publicUrl}?v=${Date.now()}`,
    path: pendingPath,
    status: "approved",
    characterId,
  });
}
