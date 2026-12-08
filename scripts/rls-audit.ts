import { createClient } from "@supabase/supabase-js";

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    console.log("Skipping live RLS audit: NEXT_PUBLIC_SUPABASE_URL not set.");
    return;
  }

  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data, error } = await admin.rpc("audit_public_rls");
  if (error) {
    console.error("RLS audit RPC error:", error.message);
    process.exit(1);
  }

  const rows = (data ?? []) as Array<{
    table_name: string;
    rls_enabled: boolean;
    policy_count: number;
  }>;

  const missing = rows.filter((r) => !r.rls_enabled);
  console.table(rows);

  if (missing.length > 0) {
    console.error(
      "RLS AUDIT FAILED: Tables missing RLS:",
      missing.map((m) => m.table_name)
    );
    process.exit(1);
  }
  console.log("RLS audit passed: all public tables have RLS enabled.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
