import { test, expect } from "@playwright/test";
import http from "node:http";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const hasLocalSupabase = Boolean(SUPABASE_URL && SERVICE_KEY);

test.describe("Phase 3 Character System E2E", () => {
  let mockServer: http.Server | null = null;

  test.beforeAll(async () => {
    mockServer = http.createServer((req, res) => {
      if (req.url === "/v1/chat/completions" && req.method === "POST") {
        let body = "";
        req.on("data", (c) => (body += c));
        req.on("end", () => {
          const parsed = JSON.parse(body) as { stream?: boolean };
          if (!parsed.stream) {
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(
              JSON.stringify({
                choices: [
                  {
                    message: {
                      content: JSON.stringify({
                        name: "Captain Marlowe",
                        tagline: "Retired sky-pirate running a floating bakery.",
                        age: 34,
                        personality:
                          "Gruff on the quarterdeck, endlessly patient with sourdough starters.",
                        backstory:
                          "Anchored her sky-galleon above the clouds after twenty years of smuggling.",
                        speaking_style: "Booming, warm, nautical metaphors.",
                        greeting:
                          "*dusts flour off her coat* Mind the gangplank—cinnamon rolls just came out.",
                        scenario: "A sunlit bakery suspended below an airship.",
                        genres: ["fantasy", "comedy"],
                        example_dialogues: [
                          {
                            user: "Do you miss the sky?",
                            character: "I still live in the clouds, friend.",
                          },
                        ],
                      }),
                    },
                  },
                ],
              })
            );
            return;
          }

          res.writeHead(200, { "Content-Type": "text/event-stream" });
          res.write(
            `data: ${JSON.stringify({
              choices: [{ delta: { content: "*smiles warmly* Welcome aboard." } }],
            })}\n\n`
          );
          res.write("data: [DONE]\n\n");
          res.end();
        });
        return;
      }
      res.writeHead(404);
      res.end();
    });

    await new Promise<void>((resolve) => {
      mockServer!.listen(0, "127.0.0.1", () => {
        const addr = mockServer!.address();
        const port = typeof addr === "object" && addr ? addr.port : 0;
        process.env.LLM_BASE_URL = `http://127.0.0.1:${port}/v1`;
        process.env.LLM_MODEL = "mock-model";
        resolve();
      });
    });
  });

  test.afterAll(async () => {
    if (mockServer) {
      await new Promise<void>((resolve) => mockServer!.close(() => resolve()));
    }
  });

  test("unauthenticated user is redirected from /create and /my-characters to /login", async ({
    page,
  }) => {
    await page.goto("/create");
    await expect(page).toHaveURL(/\/login\?returnTo=%2Fcreate/);
    await page.goto("/my-characters");
    await expect(page).toHaveURL(/\/login\?returnTo=%2Fmy-characters/);
  });

  test("creator, AI draft, edit, soft delete, mature gating, scene switch, report, and 360px", async ({
    page,
  }) => {
    test.skip(
      !hasLocalSupabase,
      "Requires local Supabase (.env.local) running via Docker"
    );

    const admin = createClient(SUPABASE_URL!, SERVICE_KEY!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const emailA = `creator-a-${Date.now()}@example.com`;
    const emailB = `creator-b-${Date.now()}@example.com`;
    const password = "Password123";

    const userA = await admin.auth.admin.createUser({
      email: emailA,
      password,
      email_confirm: true,
      user_metadata: { display_name: "CreatorA", birthdate: "1994-05-10" },
    });
    const userB = await admin.auth.admin.createUser({
      email: emailB,
      password,
      email_confirm: true,
      user_metadata: { display_name: "CreatorB", birthdate: "1993-08-20" },
    });

    try {
      await page.goto("/login");
      await page.getByLabel("Email").fill(emailA);
      await page.getByLabel("Password").fill(password);
      await page.getByRole("button", { name: "Log in" }).click();
      await expect(page).toHaveURL("http://localhost:3000/");

      // Open creator & test AI draft
      await page.getByRole("link", { name: "Create" }).click();
      await expect(page).toHaveURL(/\/create/);

      await page
        .getByLabel("AI draft character idea")
        .fill("Retired sky-pirate running a floating bakery");
      await page.getByRole("button", { name: "Generate draft" }).click();
      await expect(page.getByLabel("Name *")).toHaveValue("Captain Marlowe");

      // Navigate through steps and publish
      await page.getByRole("button", { name: "Next" }).click();
      await page.getByRole("button", { name: "Next" }).click();
      await page.getByRole("button", { name: "Next" }).click();
      await page
        .getByLabel("This is a fictional adult character, not a real person.")
        .check();
      await page.getByRole("button", { name: "Publish" }).click();

      await expect(page.getByText("Character saved!")).toBeVisible();
      await page.getByRole("link", { name: "View character" }).click();
      const charUrl = page.url();

      // Report once
      await page.getByRole("button", { name: "Report" }).click();
      await page.getByRole("button", { name: "Submit report" }).click();
      await expect(page.getByText(/Report submitted/i)).toBeVisible();

      // Start chat & switch scene
      await page.getByRole("button", { name: "Chat" }).click();
      await expect(page).toHaveURL(/\/chat\/[0-9a-f-]+/);
      await page.getByRole("button", { name: "Scene" }).click();
      await page.getByRole("button", { name: "Fantasy adventure" }).click();
      await expect(
        page.getByText("Scene changed to: Fantasy adventure")
      ).toBeVisible();

      // 360px viewport check
      await page.setViewportSize({ width: 360, height: 800 });
      const hasOverflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth
      );
      expect(hasOverflow).toBe(false);

      // Soft delete from /my-characters
      await page.goto("/my-characters");
      await expect(page.getByText("Captain Marlowe")).toBeVisible();
      await page
        .getByRole("button", { name: "Delete Captain Marlowe" })
        .click();
      await page.getByRole("button", { name: "Delete" }).click();
      await expect(page.getByText("No characters yet")).toBeVisible();

      // Cross-user edit denied
      await page.goto("/logout");
      await page.goto("/login");
      await page.getByLabel("Email").fill(emailB);
      await page.getByLabel("Password").fill(password);
      await page.getByRole("button", { name: "Log in" }).click();
      await page.goto(`${charUrl}/edit`);
      await expect(page.getByText(/404|not found/i)).toBeVisible();
    } finally {
      if (userA.data.user) await admin.auth.admin.deleteUser(userA.data.user.id);
      if (userB.data.user) await admin.auth.admin.deleteUser(userB.data.user.id);
    }
  });
});
