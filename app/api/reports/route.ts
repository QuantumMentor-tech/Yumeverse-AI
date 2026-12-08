import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/error";
import { InMemorySlidingWindowLimiter } from "@/lib/rate-limit";

const reportRateLimiter = new InMemorySlidingWindowLimiter(10, 60 * 60_000);

const REPORT_REASONS = [
  "underage or childlike character",
  "real person",
  "hateful content",
  "spam",
  "other",
] as const;

const reportSchema = z.object({
  targetType: z.enum(["character", "avatar", "message", "user"]),
  targetId: z.string().uuid("Invalid target ID."),
  reason: z.enum(REPORT_REASONS),
  note: z
    .string()
    .trim()
    .max(300, "Note must be 300 characters or fewer.")
    .optional()
    .default(""),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return apiError(401, "UNAUTHORIZED", "Please log in to submit a report.");
  }

  const rate = await reportRateLimiter.check(user.id);
  if (!rate.allowed) {
    return apiError(
      429,
      "RATE_LIMITED",
      `Report limit reached (10 per hour). Try again in ${rate.retryAfterSeconds}s.`,
      { "Retry-After": String(rate.retryAfterSeconds) }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, "INVALID_JSON", "Invalid request body.");
  }

  const parsed = reportSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid report."
    );
  }

  const reasonText = parsed.data.note
    ? `${parsed.data.reason}: ${parsed.data.note}`
    : parsed.data.reason;

  const { error } = await supabase.from("reports").insert({
    reporter_id: user.id,
    target_type: parsed.data.targetType,
    target_id: parsed.data.targetId,
    reason: reasonText,
  });

  if (error) {
    // Duplicate reports on same target by one user are ignored
    if (error.code === "23505") {
      return NextResponse.json({ reported: true, duplicate: true });
    }
    return apiError(500, "DB_ERROR", "Failed to submit report.");
  }

  return NextResponse.json({ reported: true }, { status: 201 });
}
