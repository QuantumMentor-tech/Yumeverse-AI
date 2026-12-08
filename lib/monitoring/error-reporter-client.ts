"use client";

export function reportErrorClient(
  error: Error,
  context: Record<string, unknown> = {}
): void {
  if (process.env.NODE_ENV !== "production") {
    console.error("[client-error]", error.name, error.message, context);
  }
}
