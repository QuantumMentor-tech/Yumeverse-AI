export type LogLevel = "info" | "warn" | "error";

const FORBIDDEN_LOG_KEYS = new Set([
  "content",
  "message",
  "text",
  "prompt",
  "memory",
]);

export function sanitizeLogMeta(
  meta?: Record<string, unknown>
): Record<string, unknown> {
  if (!meta) return {};
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta)) {
    if (FORBIDDEN_LOG_KEYS.has(k.toLowerCase())) {
      throw new Error(`Forbidden log field detected: ${k}`);
    }
    clean[k] = v;
  }
  return clean;
}

function writeLog(
  level: LogLevel,
  event: string,
  meta?: Record<string, unknown>
) {
  const safeMeta = sanitizeLogMeta(meta);
  const entry = {
    ts: new Date().toISOString(),
    level,
    event,
    requestId: safeMeta.requestId ?? undefined,
    ...safeMeta,
  };
  const line = JSON.stringify(entry);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export const logger = {
  info: (event: string, meta?: Record<string, unknown>) =>
    writeLog("info", event, meta),
  warn: (event: string, meta?: Record<string, unknown>) =>
    writeLog("warn", event, meta),
  error: (event: string, meta?: Record<string, unknown>) =>
    writeLog("error", event, meta),
};
