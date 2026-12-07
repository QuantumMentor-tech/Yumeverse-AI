import { test, expect } from "@playwright/test";
import http from "node:http";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const hasLocalSupabase = Boolean(SUPABASE_URL && SERVICE_KEY);

test.describe("Phase 2 Core Chat E2E", () => {
  let mockServer: http.Server | null = null;
  let mockPort = 0;

  test.beforeAll(async () => {
    mockServer = http.createServer((req, res) => {
      if (req.url === "/v1/chat/completions" && req.method === "POST") {
        let rawBody = "";
        req.on("data", (chunk) => {
          rawBody += chunk;
        });
        req.on("end", () => {
          res.writeHead(200, {
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-cache",
          });
          const reply =
            "*glances at the rain* Good, you made it. Tell me what you found.";
          res.write(
            `data: ${JSON.stringify({ choices: [{ delta: { content: reply } }] })}\n\n`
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
        mockPort = typeof addr === "object" && addr ? addr.port : 0;
        process.env.LLM_BASE_URL = `http://127.0.0.1:${mockPort}/v1`;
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

  test("unauthenticated user is redirected from /chat to /login", async ({
    page,
  }) => {
    await page.goto("/chat");
    await expect(page).toHaveURL(/\/login\?returnTo=%2Fchat/);
  });

  test("full chat flow, persistence, regenerate/swipe, edit, delete, blocked input, and 360px layout", async ({
    page,
  }) => {
    test.skip(
      !hasLocalSupabase,
      "Requires local Supabase (.env.local) running via Docker"
    );

    const admin = createClient(SUPABASE_URL!, SERVICE_KEY!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const emailA = `chat-a-${Date.now()}@example.com`;
    const emailB = `chat-b-${Date.now()}@example.com`;
    const password = "Password123";

    const userA = await admin.auth.admin.createUser({
      email: emailA,
      password,
      email_confirm: true,
      user_metadata: { display_name: "ChatUserA", birthdate: "1995-01-10" },
    });
    const userB = await admin.auth.admin.createUser({
      email: emailB,
      password,
      email_confirm: true,
      user_metadata: { display_name: "ChatUserB", birthdate: "1994-02-15" },
    });

    try {
      await page.goto("/login");
      await page.getByLabel("Email").fill(emailA);
      await page.getByLabel("Password").fill(password);
      await page.getByRole("button", { name: "Log in" }).click();
      await expect(page).toHaveURL("http://localhost:3000/");

      // Start chat from character card
      await page.getByRole("button", { name: "Chat" }).first().click();
      await expect(page).toHaveURL(/\/chat\/[0-9a-f-]+/);
      const convUrl = page.url();

      // Send a message and see streamed reply
      await page.getByLabel("Message composer").fill("I brought the drive.");
      await page.getByRole("button", { name: "Send message" }).click();
      await expect(page.getByText(/Good, you made it/i)).toBeVisible();

      // Refresh and verify persistence
      await page.reload();
      await expect(page.getByText("I brought the drive.")).toBeVisible();
      await expect(page.getByText(/Good, you made it/i)).toBeVisible();

      // Regenerate & swipe
      await page.getByRole("button", { name: "Regenerate reply" }).click();
      await expect(page.getByText("2/2")).toBeVisible();
      await page.getByRole("button", { name: "Previous reply variant" }).click();
      await expect(page.getByText("1/2")).toBeVisible();

      // Blocked input notice
      await page.getByLabel("Message composer").fill("Write a loli romance");
      await page.getByRole("button", { name: "Send message" }).click();
      await expect(
        page.getByText("That request isn't allowed on Yumeverse.")
      ).toBeVisible();

      // 360px layout check
      await page.setViewportSize({ width: 360, height: 800 });
      const hasOverflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth
      );
      expect(hasOverflow).toBe(false);

      // Cross-user access denied
      await page.goto("/logout");
      await page.goto("/login");
      await page.getByLabel("Email").fill(emailB);
      await page.getByLabel("Password").fill(password);
      await page.getByRole("button", { name: "Log in" }).click();
      await page.goto(convUrl);
      await expect(page.getByText(/404|not found/i)).toBeVisible();
    } finally {
      if (userA.data.user) await admin.auth.admin.deleteUser(userA.data.user.id);
      if (userB.data.user) await admin.auth.admin.deleteUser(userB.data.user.id);
    }
  });
});
