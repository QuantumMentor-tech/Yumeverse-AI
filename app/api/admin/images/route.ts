import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { getStaffContext, writeAuditLog } from "@/lib/admin/auth";

const reviewImageSchema = z.object({
  scanId: z.string().uuid(),
  decision: z.enum(["approved", "rejected"]),
});

export async function POST(request: Request) {
  const staff = await getStaffContext();
  if (!staff) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = reviewImageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: scan } = await admin
    .from("image_scans")
    .select("id, owner_id, storage_path, status")
    .eq("id", parsed.data.scanId)
    .maybeSingle();

  if (!scan) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (parsed.data.decision === "approved") {
    const { data: blob } = await admin.storage
      .from("avatars-pending")
      .download(scan.storage_path);

    if (blob) {
      const buf = Buffer.from(await blob.arrayBuffer());
      await admin.storage.from("avatars").upload(scan.storage_path, buf, {
        contentType: "image/webp",
        upsert: true,
      });
      await admin.storage.from("avatars-pending").remove([scan.storage_path]);
    }
  } else {
    await admin.storage.from("avatars-pending").remove([scan.storage_path]);
  }

  await admin
    .from("image_scans")
    .update({
      status: parsed.data.decision,
      reviewed_by: staff.userId,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", scan.id);

  await writeAuditLog({
    actorId: staff.userId,
    action: `image_${parsed.data.decision}`,
    targetType: "image_scan",
    targetId: scan.id,
  });

  return NextResponse.json({ ok: true });
}
