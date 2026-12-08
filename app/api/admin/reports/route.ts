import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { getStaffContext, writeAuditLog } from "@/lib/admin/auth";

const bulkDismissSchema = z.object({
  reportIds: z.array(z.string().uuid()).min(1).max(100),
});

export async function PATCH(request: Request) {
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

  const parsed = bulkDismissSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid report IDs" }, { status: 400 });
  }

  const admin = createAdminClient();
  const now = new Date().toISOString();

  await admin
    .from("reports")
    .update({
      status: "dismissed",
      assigned_to: staff.userId,
      resolved_at: now,
      resolution_note: "Bulk dismissed by staff",
    })
    .in("id", parsed.data.reportIds);

  await writeAuditLog({
    actorId: staff.userId,
    action: "bulk_dismiss_reports",
    targetType: "report",
    targetId: parsed.data.reportIds[0] ?? "batch",
    metadata: { count: parsed.data.reportIds.length },
  });

  return NextResponse.json({ dismissed: parsed.data.reportIds.length });
}
