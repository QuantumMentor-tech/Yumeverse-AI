import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/error";
import { processMemoryJob } from "@/lib/memory/jobs";

export async function POST(request: Request) {
  const expectedSecret = process.env.MEMORY_WORKER_SECRET;
  if (!expectedSecret) {
    return apiError(503, "WORKER_DISABLED", "Memory worker is not configured.");
  }

  const headerSecret =
    request.headers.get("x-worker-secret") ??
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");

  if (!headerSecret || headerSecret !== expectedSecret) {
    return apiError(401, "UNAUTHORIZED", "Invalid worker secret.");
  }

  let jobId: string | undefined;
  try {
    const body = (await request.json()) as { jobId?: string };
    if (typeof body?.jobId === "string") {
      jobId = body.jobId;
    }
  } catch {
    // Optional body
  }

  const result = await processMemoryJob({
    supabaseAdmin: createAdminClient(),
    jobId,
  });

  return NextResponse.json(result);
}
