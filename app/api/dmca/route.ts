import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/error";
import { sendTransactionalEmail } from "@/lib/email";

const dmcaSchema = z.object({
  claimantName: z.string().trim().min(2).max(120),
  claimantEmail: z.string().trim().email(),
  workDescription: z.string().trim().min(10).max(2000),
  infringingUrl: z.string().trim().url().max(500),
  statementGoodFaith: z.literal(true),
  statementAccuracy: z.literal(true),
  signature: z.string().trim().min(2).max(120),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, "INVALID_JSON", "Invalid request body.");
  }

  const parsed = dmcaSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Please complete all required fields."
    );
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("dmca_notices")
    .insert({
      claimant_name: parsed.data.claimantName,
      claimant_email: parsed.data.claimantEmail,
      work_description: parsed.data.workDescription,
      infringing_url: parsed.data.infringingUrl,
      statement_good_faith: parsed.data.statementGoodFaith,
      statement_accuracy: parsed.data.statementAccuracy,
      signature: parsed.data.signature,
      status: "open",
    })
    .select("id")
    .single();

  if (error || !data) {
    return apiError(500, "DB_ERROR", "Failed to record DMCA notice.");
  }

  void sendTransactionalEmail({
    to: parsed.data.claimantEmail,
    subject: "Yumeverse DMCA Notice Received",
    text: `Your DMCA takedown notice (Reference ID: ${data.id}) has been received and queued for review.`,
  });

  return NextResponse.json({ id: data.id }, { status: 201 });
}
