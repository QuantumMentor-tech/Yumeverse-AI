import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/error";
import { flushUserQuotaToPostgres, getUtcDateString } from "@/lib/usage/quota";
import { cleanupStaleMemoryJobs } from "@/lib/usage/abuse";

export async function POST(request: Request) {
  const expected = process.env.MEMORY_WORKER_SECRET;
  const provided = request.headers.get("x-worker-secret");
  if (!expected || provided !== expected) {
    return apiError(401, "UNAUTHORIZED", "Invalid worker secret.");
  }

  const admin = createAdminClient();
  const dateStr = getUtcDateString();

  const { data: activeRows } = await admin
    .from("daily_usage")
    .select("user_id")
    .eq("usage_date", dateStr)
    .limit(500);

  for (const row of activeRows ?? []) {
    await flushUserQuotaToPostgres(row.user_id, dateStr);
  }

  const cleanedJobs = await cleanupStaleMemoryJobs(admin);

  return NextResponse.json({
    flushedUsers: (activeRows ?? []).length,
    cleanedJobs,
  });
}
