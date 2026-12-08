import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { getStaffContext, writeAuditLog } from "@/lib/admin/auth";

const escalationSchema = z.object({
  id: z.string().uuid(),
  notes: z.string().trim().max(500).optional().default(""),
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

  const parsed = escalationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const admin = createAdminClient();
  await admin
    .from("escalations")
    .update({
      status: "handled",
      handled_by: staff.userId,
      handled_at: new Date().toISOString(),
      notes: parsed.data.notes,
    })
    .eq("id", parsed.data.id);

  await writeAuditLog({
    actorId: staff.userId,
    action: "escalation_handled",
    targetType: "escalation",
    targetId: parsed.data.id,
  });

  return NextResponse.json({ ok: true });
}
