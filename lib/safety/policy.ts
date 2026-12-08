import crypto from "node:crypto";
import { createAdminClient } from "@/lib/supabase/server";
import { isAdult } from "@/lib/validators/auth";

export type UserRole = "user" | "moderator" | "admin";
export type AccountStatus = "active" | "suspended" | "banned";

export interface ContentPolicy {
  userId: string | null;
  adultModeEnabled: boolean;
  canViewMature: boolean;
  isAdultByBirthdate: boolean;
  role: UserRole;
  status: AccountStatus;
  statusReason: string | null;
  statusUntil: string | null;
  warningMessage: string | null;
  termsVersionAccepted: string | null;
  ageVerified: boolean;
}

export function getLegalVersions() {
  return {
    termsVersion: process.env.LEGAL_TERMS_VERSION || "2026-12-01",
    privacyVersion: process.env.LEGAL_PRIVACY_VERSION || "2026-12-01",
  };
}

export function hashIpAddress(ip: string | null | undefined): string | null {
  if (!ip) return null;
  const salt = process.env.IP_HASH_SALT || "yumeverse-default-salt";
  return crypto
    .createHash("sha256")
    .update(`${salt}:${ip}`)
    .digest("hex");
}

export async function getContentPolicy(
  userId: string | null
): Promise<ContentPolicy> {
  if (!userId) {
    return {
      userId: null,
      adultModeEnabled: false,
      canViewMature: false,
      isAdultByBirthdate: false,
      role: "user",
      status: "active",
      statusReason: null,
      statusUntil: null,
      warningMessage: null,
      termsVersionAccepted: null,
      ageVerified: false,
    };
  }

  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select(
      "birthdate, adult_mode, role, status, status_reason, status_until, warning_message, terms_version_accepted, age_verified_at"
    )
    .eq("id", userId)
    .maybeSingle();

  if (!profile) {
    return {
      userId,
      adultModeEnabled: false,
      canViewMature: false,
      isAdultByBirthdate: false,
      role: "user",
      status: "active",
      statusReason: null,
      statusUntil: null,
      warningMessage: null,
      termsVersionAccepted: null,
      ageVerified: false,
    };
  }

  let status = (profile.status as AccountStatus) ?? "active";
  let statusReason = profile.status_reason ?? null;
  let statusUntil = profile.status_until ?? null;

  // Auto-expire temporary suspensions once status_until has passed
  if (
    status === "suspended" &&
    statusUntil &&
    new Date(statusUntil).getTime() <= Date.now()
  ) {
    await admin
      .from("profiles")
      .update({
        status: "active",
        status_reason: null,
        status_until: null,
      })
      .eq("id", userId);
    status = "active";
    statusReason = null;
    statusUntil = null;
  }

  const isAdultByBirthdate = Boolean(
    profile.birthdate && isAdult(profile.birthdate)
  );
  const adultModeEnabled = Boolean(profile.adult_mode) && isAdultByBirthdate;

  return {
    userId,
    adultModeEnabled,
    canViewMature: adultModeEnabled && status === "active",
    isAdultByBirthdate,
    role: (profile.role as UserRole) ?? "user",
    status,
    statusReason,
    statusUntil,
    warningMessage: profile.warning_message ?? null,
    termsVersionAccepted: profile.terms_version_accepted ?? null,
    ageVerified: Boolean(profile.age_verified_at),
  };
}

export async function logLegalAcceptance(params: {
  userId: string;
  document: "terms" | "privacy" | "adult_mode";
  version: string;
  ip?: string | null;
}) {
  const admin = createAdminClient();
  await admin.from("legal_acceptances").insert({
    user_id: params.userId,
    document: params.document,
    version: params.version,
    ip_hash: hashIpAddress(params.ip),
  });
}

export function isStaffRole(role: UserRole): boolean {
  return role === "moderator" || role === "admin";
}
