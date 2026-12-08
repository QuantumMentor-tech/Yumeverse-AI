import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/error";

const REPORT_REASONS = [
  "underage or childlike character",
  "real person",
  "hateful content",
  "spam",
  "other",
] as const;

const reportSchema = z.object({
  targetType: z.enum(["character"]),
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
    if (error.code === "23505") {
      return apiError(
        409,
        "ALREADY_REPORTED",
        "You have already reported this character."
      );
    }
    return apiError(500, "DB_ERROR", "Failed to submit report.");
  }

  return NextResponse.json({ reported: true }, { status: 201 });
}
