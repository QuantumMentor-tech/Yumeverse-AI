import crypto from "node:crypto";
import { createAdminClient } from "@/lib/supabase/server";

export function hashInviteCode(code: string): string {
  return crypto
    .createHash("sha256")
    .update(code.trim().toUpperCase())
    .digest("hex");
}

export function generateRawInviteCode(): string {
  return `YUME-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
}

export async function createInviteCode(
  actorId: string,
  label?: string,
  expiresInDays = 14
): Promise<{ id: string; code: string; expiresAt: string }> {
  const admin = createAdminClient();
  const code = generateRawInviteCode();
  const codeHash = hashInviteCode(code);
  const expiresAt = new Date(
    Date.now() + expiresInDays * 86_400_000
  ).toISOString();

  const { data, error } = await admin
    .from("invite_codes")
    .insert({
      code_hash: codeHash,
      label: label?.slice(0, 80) || null,
      created_by: actorId,
      expires_at: expiresAt,
    })
    .select("id")
    .single();

  if (error || !data) {
    throw new Error("Could not create invite code.");
  }

  await admin.from("audit_log").insert({
    actor_id: actorId,
    action: "invite_code_created",
    target_type: "invite_code",
    target_id: data.id,
    metadata: { label: label ?? null },
  });

  return { id: data.id, code, expiresAt };
}

export async function revokeInviteCode(
  inviteId: string,
  actorId: string
): Promise<void> {
  const admin = createAdminClient();
  await admin
    .from("invite_codes")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", inviteId)
    .is("used_at", null);

  await admin.from("audit_log").insert({
    actor_id: actorId,
    action: "invite_code_revoked",
    target_type: "invite_code",
    target_id: inviteId,
  });
}

export async function verifyAndConsumeInviteCode(
  rawCode: string,
  userId?: string | null
): Promise<boolean> {
  if (!rawCode.trim()) return false;
  const admin = createAdminClient();
  const codeHash = hashInviteCode(rawCode);
  const nowIso = new Date().toISOString();

  const { data: row } = await admin
    .from("invite_codes")
    .select("id, used_at, revoked_at, expires_at")
    .eq("code_hash", codeHash)
    .maybeSingle();

  if (!row || row.used_at || row.revoked_at) return false;
  if (row.expires_at && new Date(row.expires_at).getTime() < Date.now()) {
    return false;
  }

  const { error } = await admin
    .from("invite_codes")
    .update({
      used_by: userId ?? null,
      used_at: nowIso,
    })
    .eq("id", row.id)
    .is("used_at", null);

  return !error;
}
