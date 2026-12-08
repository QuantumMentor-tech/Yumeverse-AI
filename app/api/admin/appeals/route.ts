import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { getStaffContext, writeAuditLog } from "@/lib/admin/auth";

const reviewAppealSchema = z.object({
  appealId: z.string().uuid(),
  decision: z.enum(["upheld", "reversed"]),
  adminNote: z.string().trim().max(500).optional().default(""),
});

export async function PATCH(request: Request) {
  const staff = await getStaffContext({ adminOnly: true });
  if (!staff) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = reviewAppealSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: appeal } = await admin
    .from("appeals")
    .select("id, user_id, moderation_action_id")
    .eq("id", parsed.data.appealId)
    .maybeSingle();

  if (!appeal) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await admin
    .from("appeals")
    .update({
      status: parsed.data.decision,
      admin_note: parsed.data.adminNote,
      reviewed_by: staff.userId,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", appeal.id);

  if (parsed.data.decision === "reversed") {
    await admin
      .from("profiles")
      .update({ status: "active", status_reason: null, status_until: null })
      .eq("id", appeal.user_id);
  }

  await writeAuditLog({
    actorId: staff.userId,
    action: `appeal_${parsed.data.decision}`,
    targetType: "appeal",
    targetId: appeal.id,
  });

  return NextResponse.json({ ok: true });
}
