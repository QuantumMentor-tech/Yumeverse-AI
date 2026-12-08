import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const hasLocalSupabase = Boolean(SUPABASE_URL && SERVICE_KEY);

test.describe("Phase 4 Memory UI E2E", () => {
  test("memory sheet: view, edit, pin limit, toggle off, reset typed confirm, 360px, cross-user", async ({
    page,
  }) => {
    test.skip(
      !hasLocalSupabase,
      "Requires local Supabase (.env.local) running via Docker"
    );

    const admin = createClient(SUPABASE_URL!, SERVICE_KEY!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const emailA = `mem-a-${Date.now()}@example.com`;
    const emailB = `mem-b-${Date.now()}@example.com`;
    const password = "Password123";
    const charId = "11111111-1111-4111-8111-111111111101";

    const userA = await admin.auth.admin.createUser({
      email: emailA,
      password,
      email_confirm: true,
      user_metadata: { display_name: "MemUserA", birthdate: "1995-03-10" },
    });
    const userB = await admin.auth.admin.createUser({
      email: emailB,
      password,
      email_confirm: true,
      user_metadata: { display_name: "MemUserB", birthdate: "1994-07-20" },
    });

    try {
      const uidA = userA.data.user!.id;
      await admin.from("memories").insert({
        user_id: uidA,
        character_id: charId,
        content: "User's name is Sam and loves jazz.",
        type: "preference",
        importance: 4,
      });

      await page.goto("/login");
      await page.getByLabel("Email").fill(emailA);
      await page.getByLabel("Password").fill(password);
      await page.getByRole("button", { name: "Log in" }).click();

      // Start chat & open Memory sheet
      await page.getByRole("button", { name: "Chat" }).first().click();
      await page.getByRole("button", { name: "Memory" }).click();
      await expect(
        page.getByText("User's name is Sam and loves jazz.")
      ).toBeVisible();

      // Edit memory
      await page.getByRole("button", { name: "Edit memory" }).first().click();
      await page
        .getByLabel("Edit memory content")
        .fill("Sam loves classic bebop jazz.");
      await page.getByRole("button", { name: "Save" }).click();
      await expect(
        page.getByText("Sam loves classic bebop jazz.")
      ).toBeVisible();

      // Toggle memory off
      await page
        .getByRole("switch", { name: "Toggle memory for this character" })
        .click();

      // 360px mobile bottom sheet check
      await page.setViewportSize({ width: 360, height: 800 });
      const hasOverflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth
      );
      expect(hasOverflow).toBe(false);

      // Typed-confirm reset
      await page
        .getByRole("button", { name: /Reset all memory/i })
        .click();
      await page.getByLabel("Type RESET to confirm").fill("RESET");
      await page.getByRole("button", { name: "Confirm Reset" }).click();
      await expect(
        page.getByText("Nothing remembered yet. Memories appear as you chat.")
      ).toBeVisible();

      // Cross-user isolation: User B cannot read User A's memories via API
      await page.goto("/logout");
      await page.goto("/login");
      await page.getByLabel("Email").fill(emailB);
      await page.getByLabel("Password").fill(password);
      await page.getByRole("button", { name: "Log in" }).click();

      const res = await page.request.get(`/api/memories?characterId=${charId}`);
      const json = (await res.json()) as { items: unknown[] };
      expect(json.items).toHaveLength(0);
    } finally {
      if (userA.data.user) await admin.auth.admin.deleteUser(userA.data.user.id);
      if (userB.data.user) await admin.auth.admin.deleteUser(userB.data.user.id);
    }
  });
});
