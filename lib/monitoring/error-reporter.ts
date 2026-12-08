const SENSITIVE_KEYS = new Set([
  "content",
  "message",
  "text",
  "prompt",
  "memory",
  "body",
  "headers",
  "cookie",
  "cookies",
  "authorization",
  "token",
  "password",
  "secret",
  "api_key",
  "apikey",
]);

export function scrubErrorPayload(value: unknown, depth = 0): unknown {
  if (depth > 5) return "[TRUNCATED]";
  if (value === null || value === undefined) return value;
  if (typeof value === "string") {
    return value.length > 300 ? `${value.slice(0, 300)}...` : value;
  }
  if (typeof value !== "object") return value;
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => scrubErrorPayload(item, depth + 1));
  }

  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (SENSITIVE_KEYS.has(k.toLowerCase())) {
      out[k] = "[SCRUBBED]";
    } else {
      out[k] = scrubErrorPayload(v, depth + 1);
    }
  }
  return out;
}

export async function reportErrorServer(
  error: unknown,
  context: Record<string, unknown> = {}
): Promise<void> {
  const errObj =
    error instanceof Error
      ? { name: error.name, message: error.message.slice(0, 300) }
      : { message: String(error).slice(0, 300) };

  const payload = {
    ts: new Date().toISOString(),
    error: errObj,
    context: scrubErrorPayload(context),
  };

  const dsn = process.env.ERROR_REPORTING_DSN;
  if (!dsn) {
    console.error("[error-reporter]", JSON.stringify(payload));
    return;
  }

  try {
    await fetch(dsn, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(2500),
    });
  } catch {
    // Never throw from error reporting
  }
}
