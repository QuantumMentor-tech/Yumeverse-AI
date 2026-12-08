import { createAdminClient } from "@/lib/supabase/server";

export interface KillSwitches {
  signups_disabled: boolean;
  chat_disabled: boolean;
  character_creation_disabled: boolean;
  image_uploads_disabled: boolean;
  maintenance_mode: boolean;
  invite_only: boolean;
}

export type KillSwitchKey = keyof KillSwitches;

const SETTING_KEYS: KillSwitchKey[] = [
  "signups_disabled",
  "chat_disabled",
  "character_creation_disabled",
  "image_uploads_disabled",
  "maintenance_mode",
  "invite_only",
];

export function getDefaultKillSwitches(): KillSwitches {
  return {
    signups_disabled: process.env.SIGNUPS_ENABLED === "false",
    chat_disabled: false,
    character_creation_disabled: false,
    image_uploads_disabled: false,
    maintenance_mode: process.env.MAINTENANCE_MODE === "true",
    invite_only: process.env.INVITE_ONLY === "true",
  };
}

export async function getKillSwitches(): Promise<KillSwitches> {
  const result = getDefaultKillSwitches();
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    return result;
  }

  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from("system_settings")
      .select("key, value")
      .in("key", SETTING_KEYS);

    for (const row of data ?? []) {
      const k = row.key as KillSwitchKey;
      const val = row.value as { enabled?: boolean } | boolean | null;
      const enabled =
        typeof val === "boolean"
          ? val
          : typeof val === "object" && val !== null
            ? Boolean(val.enabled)
            : false;
      if (k in result) {
        result[k] = result[k] || enabled;
      }
    }
  } catch {
    // Fallback to env defaults
  }

  return result;
}

export async function setKillSwitch(
  key: KillSwitchKey,
  enabled: boolean,
  actorId: string
): Promise<void> {
  const admin = createAdminClient();
  await admin.from("system_settings").upsert({
    key,
    value: { enabled },
    updated_by: actorId,
    updated_at: new Date().toISOString(),
  });

  await admin.from("audit_log").insert({
    actor_id: actorId,
    action: "kill_switch_updated",
    target_type: "system_settings",
    target_id: key,
    metadata: { enabled },
  });
}
