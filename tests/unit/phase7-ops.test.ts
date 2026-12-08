import { describe, expect, it } from "vitest";
import { getMissingSafetyEnvVars, validateProductionSafetyEnv } from "@/lib/env";
import { hashInviteCode } from "@/lib/ops/invite-codes";
import { getDefaultKillSwitches } from "@/lib/ops/kill-switches";

describe("Phase 7 ops, boot guard, invites, and kill switches", () => {
  it("fails production boot when required safety env vars are missing", () => {
    expect(() =>
      validateProductionSafetyEnv({ NODE_ENV: "production" })
    ).toThrow(/missing required safety env vars/);

    expect(
      getMissingSafetyEnvVars({
        IMAGE_MODERATION_PROVIDER: "hive",
        HASH_MATCH_PROVIDER: "photodna",
        SAFETY_CLASSIFIER_ENABLED: "true",
        TRUSTED_PROXY_HEADER: "x-forwarded-for",
        LEGAL_TERMS_VERSION: "2026-12-01",
        LEGAL_PRIVACY_VERSION: "2026-12-01",
      })
    ).toEqual([]);

    expect(() =>
      validateProductionSafetyEnv({
        NODE_ENV: "production",
        IMAGE_MODERATION_PROVIDER: "hive",
        HASH_MATCH_PROVIDER: "photodna",
        SAFETY_CLASSIFIER_ENABLED: "true",
        TRUSTED_PROXY_HEADER: "x-forwarded-for",
        LEGAL_TERMS_VERSION: "2026-12-01",
        LEGAL_PRIVACY_VERSION: "2026-12-01",
      })
    ).not.toThrow();
  });

  it("allows non-production boot when ALLOW_UNSAFE_START=true", () => {
    expect(() =>
      validateProductionSafetyEnv({
        NODE_ENV: "development",
        ALLOW_UNSAFE_START: "true",
      })
    ).not.toThrow();
  });

  it("hashes invite codes deterministically regardless of case or whitespace", () => {
    expect(hashInviteCode(" yume-ab12cd34 ")).toBe(
      hashInviteCode("YUME-AB12CD34")
    );
  });

  it("reads kill switch defaults from env vars", () => {
    const prev = process.env.MAINTENANCE_MODE;
    process.env.MAINTENANCE_MODE = "true";
    expect(getDefaultKillSwitches().maintenance_mode).toBe(true);
    process.env.MAINTENANCE_MODE = prev;
  });
});
