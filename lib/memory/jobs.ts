import type { SupabaseClient } from "@supabase/supabase-js";
import { completeChat } from "@/lib/llm/client";
import { embedBatch } from "@/lib/memory/embeddings";
import { extractAndStoreMemories } from "@/lib/memory/extract";

const MAX_JOB_ATTEMPTS = 3;

export async function incrementAndMaybeEnqueueMemoryJob(params: {
  supabaseAdmin: SupabaseClient;
  userId: string;
  characterId: string;
  conversationId: string;
  forceTrigger?: boolean;
}): Promise<{ enqueued: boolean; jobId?: string }> {
  const {
    supabaseAdmin,
    userId,
    characterId,
    conversationId,
    forceTrigger = false,
  } = params;

  const threshold = Math.max(
    1,
    Number(process.env.MEMORY_EXTRACT_EVERY_N_USER_MESSAGES ?? "10") || 10
  );

  const { data: stateRow } = await supabaseAdmin
    .from("user_character_state")
    .select("memory_enabled, messages_since_extraction")
    .eq("user_id", userId)
    .eq("character_id", characterId)
    .maybeSingle();

  if (stateRow && stateRow.memory_enabled === false) {
    return { enqueued: false };
  }

  const nextCount = (stateRow?.messages_since_extraction ?? 0) + 1;

  await supabaseAdmin.from("user_character_state").upsert(
    {
      user_id: userId,
      character_id: characterId,
      messages_since_extraction: nextCount,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,character_id" }
  );

  if (!forceTrigger && nextCount < threshold) {
    return { enqueued: false };
  }

  // Unique partial index prevents >1 pending job per conversation_id
  const { data: inserted, error } = await supabaseAdmin
    .from("memory_jobs")
    .insert({
      user_id: userId,
      conversation_id: conversationId,
      character_id: characterId,
      status: "pending",
    })
    .select("id")
    .maybeSingle();

  if (error || !inserted) {
    return { enqueued: false };
  }

  return { enqueued: true, jobId: inserted.id };
}

export async function processMemoryJob(params: {
  supabaseAdmin: SupabaseClient;
  jobId?: string;
  completeFn?: typeof completeChat;
  embedBatchFn?: typeof embedBatch;
}): Promise<{ processed: boolean; status?: string }> {
  const { supabaseAdmin, jobId, completeFn, embedBatchFn } = params;

  let query = supabaseAdmin
    .from("memory_jobs")
    .select("id, user_id, conversation_id, character_id, status, attempts")
    .eq("status", "pending")
    .order("created_at", { ascending: true })
    .limit(1);

  if (jobId) {
    query = query.eq("id", jobId);
  }

  const { data: jobs } = await query;
  const job = jobs?.[0];
  if (!job) {
    return { processed: false };
  }

  // Optimistic claim so concurrent workers cannot double-process the same job
  const nextAttempts = job.attempts + 1;
  const { data: claimed } = await supabaseAdmin
    .from("memory_jobs")
    .update({ status: "processing", attempts: nextAttempts })
    .eq("id", job.id)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();

  if (!claimed) {
    return { processed: false };
  }

  try {
    await extractAndStoreMemories({
      supabaseAdmin,
      userId: job.user_id,
      characterId: job.character_id,
      conversationId: job.conversation_id,
      completeFn,
      embedBatchFn,
    });

    await supabaseAdmin
      .from("memory_jobs")
      .update({ status: "done", finished_at: new Date().toISOString() })
      .eq("id", job.id);

    return { processed: true, status: "done" };
  } catch {
    const nextStatus = nextAttempts >= MAX_JOB_ATTEMPTS ? "failed" : "pending";
    await supabaseAdmin
      .from("memory_jobs")
      .update({
        status: nextStatus,
        finished_at: nextStatus === "failed" ? new Date().toISOString() : null,
      })
      .eq("id", job.id);

    return { processed: true, status: nextStatus };
  }
}

export function triggerMemoryWorkerAsync(jobId: string): void {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const secret = process.env.MEMORY_WORKER_SECRET;
  if (!secret) return;

  void fetch(`${siteUrl}/api/internal/memory-worker`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-worker-secret": secret,
    },
    body: JSON.stringify({ jobId }),
  }).catch(() => null);
}
