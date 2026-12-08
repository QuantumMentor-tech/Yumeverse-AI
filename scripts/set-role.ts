import { createClient } from "@supabase/supabase-js";

async function main() {
  const [, , email, nextRole] = process.argv;
  if (!email || !["user", "moderator", "admin"].includes(nextRole ?? "")) {
    console.error(
      "Usage: pnpm exec tsx scripts/set-role.ts <user-email> <user|moderator|admin>"
    );
    process.exit(1);
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY."
    );
  }

  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: userList, error: listErr } =
    await admin.auth.admin.listUsers();
  if (listErr) throw new Error(listErr.message);

  const user = userList.users.find(
    (u) => u.email?.toLowerCase() === email.toLowerCase()
  );
  if (!user) {
    throw new Error(`User not found: ${email}`);
  }

  const { error: updateErr } = await admin
    .from("profiles")
    .update({ role: nextRole })
    .eq("id", user.id);
  if (updateErr) throw new Error(updateErr.message);

  await admin.from("audit_log").insert({
    actor_id: null,
    action: "set_role_cli",
    target_type: "user",
    target_id: user.id,
    metadata: { role: nextRole },
  });

  console.log(`Updated ${email} (${user.id}) role to ${nextRole}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
