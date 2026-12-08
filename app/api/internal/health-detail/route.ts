import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { checkRedisHealth } from "@/lib/redis/client";
import { llmCircuitBreaker } from "@/lib/usage/budget";

export async function GET(request: Request) {
  const expected = process.env.HEALTH_INTERNAL_SECRET;
  const provided = request.headers.get("x-health-secret");

  if (!expected || provided !== expected) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let dbOk = false;
  let pendingJobs = 0;

  try {
    const admin = createAdminClient();
    const [{ error }, { count }] = await Promise.all([
      admin.from("genres").select("slug").limit(1),
      admin
        .from("memory_jobs")
        .select("id", { count: "exact", head: true })
        .eq("status", "pending"),
    ]);
    dbOk = !error;
    pendingJobs = count ?? 0;
  } catch {
    dbOk = false;
  }

  const redisOk = await checkRedisHealth();

  return NextResponse.json({
    status: dbOk ? "ok" : "degraded",
    db: dbOk,
    redis: redisOk,
    llmBreaker: llmCircuitBreaker.getState(),
    pendingMemoryJobs: pendingJobs,
  });
}
