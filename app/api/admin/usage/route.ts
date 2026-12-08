import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { getStaffContext, writeAuditLog } from "@/lib/admin/auth";
import { forceServiceMode } from "@/lib/usage/budget";
import { redisKey, withRedis } from "@/lib/redis/client";
import { getUtcDateString } from "@/lib/usage/quota";

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("force_mode"),
    mode: z.enum(["normal", "conserve", "at_capacity"]),
    durationMinutes: z.number().int().min(1).max(1440),
  }),
  z.object({
    action: z.literal("update_defaults"),
    messages: z.number().int().min(1).max(10000),
    regenerations: z.number().int().min(1).max(10000),
    drafts: z.number().int().min(1).max(1000),
  }),
  z.object({
    action: z.literal("override_user"),
    userId: z.string().uuid(),
    messages: z.number().int().min(1).max(10000),
    reason: z.string().trim().min(2).max(200),
  }),
  z.object({
    action: z.literal("reset_user"),
    userId: z.string().uuid(),
    reason: z.string().trim().min(2).max(200),
  }),
]);

export async function POST(request: Request) {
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

  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request" },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const data = parsed.data;

  if (data.action === "force_mode") {
    await forceServiceMode(data.mode, data.durationMinutes, staff.userId);
    return NextResponse.json({ ok: true });
  }

  if (data.action === "update_defaults") {
    await admin.from("system_settings").upsert(
      {
        key: "quota_defaults",
        value: {
          messages: data.messages,
          regenerations: data.regenerations,
          drafts: data.drafts,
        },
        updated_by: staff.userId,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "key" }
    );
    await writeAuditLog({
      actorId: staff.userId,
      action: "update_quota_defaults",
      targetType: "system_settings",
      targetId: "quota_defaults",
      metadata: {
        messages: data.messages,
        regenerations: data.regenerations,
        drafts: data.drafts,
      },
    });
    return NextResponse.json({ ok: true });
  }

  if (data.action === "override_user") {
    await admin.from("system_settings").upsert(
      {
        key: `quota_override:${data.userId}`,
        value: { messages: data.messages },
        updated_by: staff.userId,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "key" }
    );
    await writeAuditLog({
      actorId: staff.userId,
      action: "override_user_quota",
      targetType: "user",
      targetId: data.userId,
      metadata: { messages: data.messages, reason: data.reason },
    });
    return NextResponse.json({ ok: true });
  }

  // reset_user
  const dateStr = getUtcDateString();
  await withRedis((c) =>
    c.del(
      redisKey("quota", dateStr, data.userId, "messages"),
      redisKey("quota", dateStr, data.userId, "regenerations"),
      redisKey("quota", dateStr, data.userId, "drafts")
    )
  );
  await admin
    .from("daily_usage")
    .update({ messages: 0, regenerations: 0, drafts: 0 })
    .eq("user_id", data.userId)
    .eq("usage_date", dateStr);

  await writeAuditLog({
    actorId: staff.userId,
    action: "reset_user_quota",
    targetType: "user",
    targetId: data.userId,
    metadata: { reason: data.reason },
  });

  return NextResponse.json({ ok: true });
}
