import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/error";
import { InMemorySlidingWindowLimiter } from "@/lib/rate-limit";
import { embedText } from "@/lib/memory/embeddings";
import { filterMemoryCandidate } from "@/lib/memory/sensitive";

const memoryEditLimiter = new InMemorySlidingWindowLimiter(30, 60 * 60_000);

const editMemorySchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Memory cannot be empty.")
    .max(200, "Memory must be 200 characters or fewer."),
});

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return apiError(401, "UNAUTHORIZED", "Please log in to continue.");
  }

  const rate = await memoryEditLimiter.check(user.id);
  if (!rate.allowed) {
    return apiError(
      429,
      "RATE_LIMITED",
      `Too many memory edits. Try again in ${rate.retryAfterSeconds}s.`,
      { "Retry-After": String(rate.retryAfterSeconds) }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, "INVALID_JSON", "Invalid request body.");
  }

  const parsed = editMemorySchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid memory content."
    );
  }

  const verdict = filterMemoryCandidate(parsed.data.content);
  if (!verdict.allowed) {
    return apiError(
      422,
      "MEMORY_REJECTED",
      "Memory contains disallowed or sensitive personal information."
    );
  }

  const { data: existing } = await supabase
    .from("memories")
    .select("id, user_id")
    .eq("id", params.id)
    .maybeSingle();

  if (!existing || existing.user_id !== user.id) {
    return apiError(404, "NOT_FOUND", "Memory not found.");
  }

  let newEmbedding: string | null | undefined;
  try {
    const vec = await embedText(parsed.data.content);
    newEmbedding = JSON.stringify(vec);
  } catch {
    newEmbedding = undefined;
  }

  const { data: updated, error } = await supabase
    .from("memories")
    .update({
      content: parsed.data.content,
      ...(newEmbedding !== undefined ? { embedding: newEmbedding } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq("id", params.id)
    .eq("user_id", user.id)
    .select("id, content, type, importance, pinned, created_at, updated_at")
    .single();

  if (error || !updated) {
    return apiError(500, "DB_ERROR", "Failed to update memory.");
  }

  return NextResponse.json({ memory: updated });
}

export async function DELETE(
  _request: Request,
  { params }: { params: { id: string } }
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return apiError(401, "UNAUTHORIZED", "Please log in to continue.");
  }

  const { error } = await supabase
    .from("memories")
    .delete()
    .eq("id", params.id)
    .eq("user_id", user.id);

  if (error) {
    return apiError(500, "DB_ERROR", "Failed to delete memory.");
  }

  return NextResponse.json({ deleted: true });
}
