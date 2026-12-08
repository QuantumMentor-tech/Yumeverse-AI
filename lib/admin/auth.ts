import { createAdminClient, createClient } from "@/lib/supabase/server";
import { getContentPolicy, isStaffRole, type UserRole } from "@/lib/safety/policy";

export interface StaffContext {
  userId: string;
  role: UserRole;
  aal2: boolean;
}

export async function getStaffContext(options?: {
  adminOnly?: boolean;
  skipMfaCheck?: boolean;
}): Promise<StaffContext | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const policy = await getContentPolicy(user.id);
  if (policy.status !== "active" || !isStaffRole(policy.role)) {
    return null;
  }

  if (options?.adminOnly && policy.role !== "admin") {
    return null;
  }

  let aal2 = true;
  if (!options?.skipMfaCheck && process.env.ADMIN_MFA_REQUIRED !== "false") {
    const { data: aal } =
      await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    aal2 = aal?.currentLevel === "aal2";
    if (!aal2) return null;
  }

  return {
    userId: user.id,
    role: policy.role,
    aal2,
  };
}

export async function writeAuditLog(params: {
  actorId: string | null;
  action: string;
  targetType: string;
  targetId: string;
  metadata?: Record<string, unknown>;
}) {
  const admin = createAdminClient();
  await admin.from("audit_log").insert({
    actor_id: params.actorId,
    action: params.action,
    target_type: params.targetType,
    target_id: params.targetId,
    metadata: params.metadata ?? {},
  });
}
