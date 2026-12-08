import { createClient } from "@supabase/supabase-js";

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error("Missing Supabase env vars.");
  }

  const retentionDays = Math.max(
    1,
    Number(process.env.METRICS_RETENTION_DAYS ?? "90") || 90
  );

  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data, error } = await admin.rpc("cleanup_old_usage_events", {
    retention_days: retentionDays,
  });

  if (error) {
    throw new Error(error.message);
  }

  console.log(
    `Cleaned up ${data ?? 0} usage_events older than ${retentionDays} days.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
