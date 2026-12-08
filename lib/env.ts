const REQUIRED_SAFETY_ENV_VARS = [
  "IMAGE_MODERATION_PROVIDER",
  "HASH_MATCH_PROVIDER",
  "SAFETY_CLASSIFIER_ENABLED",
  "TRUSTED_PROXY_HEADER",
  "LEGAL_TERMS_VERSION",
  "LEGAL_PRIVACY_VERSION",
] as const;

export function getMissingSafetyEnvVars(
  env: Record<string, string | undefined> = process.env
): string[] {
  return REQUIRED_SAFETY_ENV_VARS.filter((key) => {
    const val = env[key];
    return typeof val !== "string" || val.trim().length === 0;
  });
}

export function validateProductionSafetyEnv(
  env: Record<string, string | undefined> = process.env
): void {
  const isProd = env.NODE_ENV === "production";
  const allowUnsafe = env.ALLOW_UNSAFE_START === "true" && !isProd;
  if (!isProd || allowUnsafe) return;

  const missing = getMissingSafetyEnvVars(env);
  if (missing.length > 0) {
    throw new Error(
      `Refusing to start in production: missing required safety env vars: ${missing.join(", ")}`
    );
  }
}
