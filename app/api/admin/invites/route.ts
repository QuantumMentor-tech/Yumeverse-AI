import { NextResponse } from "next/server";
import { z } from "zod";
import { getStaffContext } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { createInviteCode, revokeInviteCode } from "@/lib/ops/invite-codes";

const createSchema = z.object({
  label: z.string().max(80).optional(),
  expiresInDays: z.number().int().min(1).max(365).optional(),
});

const revokeSchema = z.object({
  id: z.string().uuid(),
});

export async function GET() {
  const staff = await getStaffContext({ adminOnly: true });
  if (!staff) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const admin = createAdminClient();
  const { data } = await admin
    .from("invite_codes")
    .select("id, label, used_at, expires_at, revoked_at, created_at")
    .order("created_at", { ascending: false })
    .limit(50);

  return NextResponse.json({ invites: data ?? [] });
}

export async function POST(req: Request) {
  const staff = await getStaffContext({ adminOnly: true });
  if (!staff) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const created = await createInviteCode(
    staff.userId,
    parsed.data.label,
    parsed.data.expiresInDays ?? 14
  );
  return NextResponse.json({ invite: created }, { status: 201 });
}

export async function DELETE(req: Request) {
  const staff = await getStaffContext({ adminOnly: true });
  if (!staff) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const parsed = revokeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid invite ID." }, { status: 400 });
  }

  await revokeInviteCode(parsed.data.id, staff.userId);
  return NextResponse.json({ ok: true });
}
