import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { getThemeHtmlClass, parseThemePreference } from "@/lib/theme";
import { scrubErrorPayload } from "@/lib/monitoring/error-reporter";

function walkTsxFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkTsxFiles(full));
    } else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) {
      out.push(full);
    }
  }
  return out;
}

describe("Phase 7 design tokens & error scrubbing", () => {
  it("contains zero hardcoded hex color values in app/ and components/", () => {
    const roots = [
      path.join(process.cwd(), "app"),
      path.join(process.cwd(), "components"),
    ];
    const hexRegex = /#[0-9a-fA-F]{3,8}\b/g;
    const violations: string[] = [];

    for (const root of roots) {
      for (const file of walkTsxFiles(root)) {
        const content = fs.readFileSync(file, "utf8");
        const matches = content.match(hexRegex);
        if (matches && matches.length > 0) {
          violations.push(`${path.relative(process.cwd(), file)}: ${matches.join(", ")}`);
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("parses theme preferences safely and maps to html classes", () => {
    expect(parseThemePreference("light")).toBe("light");
    expect(parseThemePreference("dark")).toBe("dark");
    expect(parseThemePreference("system")).toBe("system");
    expect(parseThemePreference("invalid")).toBe("system");
    expect(getThemeHtmlClass("light")).toBe("light");
    expect(getThemeHtmlClass("dark")).toBe("dark");
    expect(getThemeHtmlClass("system")).toBe("theme-system");
  });

  it("scrubs sensitive fields from error reporting payloads", () => {
    const scrubbed = scrubErrorPayload({
      route: "/api/chat",
      content: "private user message",
      message: "secret chat",
      text: "hello",
      prompt: "system prompt",
      memory: "user lives in X",
      headers: { cookie: "sb=123", authorization: "Bearer abc" },
      cookies: "session=xyz",
      body: { nested: true },
      statusCode: 500,
    }) as Record<string, unknown>;

    expect(scrubbed.route).toBe("/api/chat");
    expect(scrubbed.statusCode).toBe(500);
    expect(scrubbed.content).toBe("[SCRUBBED]");
    expect(scrubbed.message).toBe("[SCRUBBED]");
    expect(scrubbed.text).toBe("[SCRUBBED]");
    expect(scrubbed.prompt).toBe("[SCRUBBED]");
    expect(scrubbed.memory).toBe("[SCRUBBED]");
    expect(scrubbed.headers).toBe("[SCRUBBED]");
    expect(scrubbed.cookies).toBe("[SCRUBBED]");
    expect(scrubbed.body).toBe("[SCRUBBED]");
  });
});
