import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { getStaffContext, writeAuditLog } from "@/lib/admin/auth";
import { invalidateCharacterCache } from "@/lib/characters/cache";

const moderationActionSchema = z.object({
  reportId: z.string().uuid().optional().nullable(),
  targetType: z.enum(["character", "avatar", "message", "user", "conversation"]),
  targetId: z.string().uuid(),
  action: z.enum([
    "dismiss",
    "hide",
    "remove",
    "warn",
    "suspend",
    "ban",
    "unban",
    "restore",
  ]),
  reason: z.string().trim().min(2).max(300),
  durationHours: z.number().int().min(1).max(8760).optional(),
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

  const parsed = moderationActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation error" },
      { status: 400 }
    );
  }

  const { reportId, targetType, targetId, action, reason, durationHours } =
    parsed.data;

  // User ban/suspend/unban requires admin role
  if (
    (action === "ban" || action === "suspend" || action === "unban") &&
    staff.role !== "admin"
  ) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const admin = createAdminClient();
  const now = new Date().toISOString();

  if (targetType === "character") {
    if (action === "hide" || action === "remove") {
      await admin
        .from("characters")
        .update({
          moderation_status: action === "hide" ? "hidden" : "removed",
        })
        .eq("id", targetId);
    } else if (action === "restore") {
      await admin
        .from("characters")
        .update({ moderation_status: "visible" })
        .eq("id", targetId);
    }
    await invalidateCharacterCache(targetId);
  } else if (targetType === "avatar" && action === "remove") {
    await admin
      .from("characters")
      .update({ avatar_url: null })
      .eq("id", targetId);
    await invalidateCharacterCache(targetId);
  } else if (targetType === "user") {
    if (action === "warn") {
      await admin
        .from("profiles")
        .update({ warning_message: reason })
        .eq("id", targetId);
    } else if (action === "suspend") {
      const until = new Date(
        Date.now() + (durationHours ?? 24) * 3600_000
      ).toISOString();
      await admin
        .from("profiles")
        .update({
          status: "suspended",
          status_reason: reason,
          status_until: until,
        })
        .eq("id", targetId);
    } else if (action === "ban") {
      await admin
        .from("profiles")
        .update({
          status: "banned",
          status_reason: reason,
          status_until: null,
        })
        .eq("id", targetId);
    } else if (action === "unban" || action === "restore") {
      await admin
        .from("profiles")
        .update({
          status: "active",
          status_reason: null,
          status_until: null,
        })
        .eq("id", targetId);
    }
  }

  await admin.from("moderation_actions").insert({
    case_report_id: reportId ?? null,
    actor_id: staff.userId,
    target_type: targetType,
    target_id: targetId,
    action,
    reason,
  });

  if (reportId) {
    await admin
      .from("reports")
      .update({
        status: action === "dismiss" ? "dismissed" : "actioned",
        assigned_to: staff.userId,
        resolution_note: reason,
        resolved_at: now,
      })
      .eq("id", reportId);
  }

  await writeAuditLog({
    actorId: staff.userId,
    action: `moderation_${action}`,
    targetType,
    targetId,
    metadata: { reportId: reportId ?? null },
  });

  return NextResponse.json({ ok: true });
}
