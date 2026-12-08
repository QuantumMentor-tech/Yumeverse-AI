import { NextResponse } from "next/server";
import { z } from "zod";
import { getStaffContext } from "@/lib/admin/auth";
import {
  getKillSwitches,
  setKillSwitch,
  type KillSwitchKey,
} from "@/lib/ops/kill-switches";

const toggleSchema = z.object({
  key: z.enum([
    "signups_disabled",
    "chat_disabled",
    "character_creation_disabled",
    "image_uploads_disabled",
    "maintenance_mode",
    "invite_only",
  ]),
  enabled: z.boolean(),
});

export async function GET() {
  const staff = await getStaffContext({ adminOnly: true });
  if (!staff) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }
  const switches = await getKillSwitches();
  return NextResponse.json({ switches });
}

export async function POST(req: Request) {
  const staff = await getStaffContext({ adminOnly: true });
  if (!staff) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const parsed = toggleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid toggle payload." }, { status: 400 });
  }

  await setKillSwitch(
    parsed.data.key as KillSwitchKey,
    parsed.data.enabled,
    staff.userId
  );
  const switches = await getKillSwitches();
  return NextResponse.json({ switches });
}
