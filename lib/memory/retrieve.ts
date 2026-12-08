import type { SupabaseClient } from "@supabase/supabase-js";
import { embedText } from "@/lib/memory/embeddings";
import type { RelationshipStage } from "@/lib/memory/extract";

export interface RetrievedMemory {
  id: string;
  content: string;
  type: string;
  importance: number;
  pinned: boolean;
  similarity?: number;
  last_used_at: string | null;
  created_at: string;
  score: number;
}

export interface CharacterRelationshipState {
  memory_enabled: boolean;
  relationship_stage: RelationshipStage;
  mood: string;
  relationship_note: string;
}

const DEFAULT_STATE: CharacterRelationshipState = {
  memory_enabled: true,
  relationship_stage: "stranger",
  mood: "",
  relationship_note: "",
};

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export function computeRecencyScore(
  dateIso: string | null,
  now: Date = new Date()
): number {
  if (!dateIso) return 0;
  const ageMs = Math.max(0, now.getTime() - new Date(dateIso).getTime());
  return Math.max(0, 1 - ageMs / THIRTY_DAYS_MS);
}

export function scoreMemory(
  item: {
    similarity: number;
    importance: number;
    last_used_at: string | null;
    created_at: string;
  },
  now: Date = new Date()
): number {
  const recency = computeRecencyScore(
    item.last_used_at ?? item.created_at,
    now
  );
  return (
    0.7 * item.similarity +
    0.2 * (item.importance / 5) +
    0.1 * recency
  );
}

export async function retrieveMemories(params: {
  supabase: SupabaseClient;
  userId: string;
  characterId: string;
  queryText: string;
  embedFn?: typeof embedText;
}): Promise<{
  enabled: boolean;
  state: CharacterRelationshipState;
  memories: RetrievedMemory[];
}> {
  const {
    supabase,
    userId,
    characterId,
    queryText,
    embedFn = embedText,
  } = params;

  const { data: stateRow } = await supabase
    .from("user_character_state")
    .select("memory_enabled, relationship_stage, mood, relationship_note")
    .eq("user_id", userId)
    .eq("character_id", characterId)
    .maybeSingle();

  const state: CharacterRelationshipState = stateRow
    ? {
        memory_enabled: Boolean(stateRow.memory_enabled),
        relationship_stage:
          (stateRow.relationship_stage as RelationshipStage) ?? "stranger",
        mood: stateRow.mood ?? "",
        relationship_note: stateRow.relationship_note ?? "",
      }
    : DEFAULT_STATE;

  if (!state.memory_enabled) {
    return { enabled: false, state, memories: [] };
  }

  const topK = Math.max(1, Number(process.env.MEMORY_TOP_K ?? "6") || 6);

  const { data: pinnedRows } = await supabase
    .from("memories")
    .select("id, content, type, importance, pinned, last_used_at, created_at")
    .eq("user_id", userId)
    .eq("character_id", characterId)
    .eq("pinned", true)
    .order("importance", { ascending: false })
    .order("updated_at", { ascending: false })
    .limit(3);

  const pinnedMemories: RetrievedMemory[] = (pinnedRows ?? []).map((row) => ({
    ...row,
    score: 2, // Always prioritized first
  }));

  const seenIds = new Set(pinnedMemories.map((m) => m.id));
  let matchedMemories: RetrievedMemory[] = [];

  try {
    const trimmedQuery = queryText.trim().slice(0, 600);
    if (trimmedQuery.length > 0) {
      const queryVec = await embedFn(trimmedQuery);
      const { data: rpcRows, error } = await supabase.rpc("match_memories", {
        p_user: userId,
        p_character: characterId,
        p_embedding: JSON.stringify(queryVec),
        p_k: topK * 2,
        p_min_similarity: 0.25,
      });

      if (!error && Array.isArray(rpcRows)) {
        matchedMemories = rpcRows
          .filter((r) => !seenIds.has(r.id))
          .map((r) => ({
            id: r.id,
            content: r.content,
            type: r.type,
            importance: r.importance,
            pinned: Boolean(r.pinned),
            similarity: r.similarity,
            last_used_at: r.last_used_at,
            created_at: r.created_at,
            score: scoreMemory({
              similarity: Number(r.similarity ?? 0),
              importance: Number(r.importance ?? 3),
              last_used_at: r.last_used_at ?? null,
              created_at: r.created_at,
            }),
          }))
          .sort((a, b) => b.score - a.score);
      }
    }
  } catch {
    // Fallback when embedding fails or times out: recent high-importance memories
    const { data: fallbackRows } = await supabase
      .from("memories")
      .select("id, content, type, importance, pinned, last_used_at, created_at")
      .eq("user_id", userId)
      .eq("character_id", characterId)
      .order("importance", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(topK);

    matchedMemories = (fallbackRows ?? [])
      .filter((r) => !seenIds.has(r.id))
      .map((r) => ({
        ...r,
        score: r.importance / 5,
      }));
  }

  const combined = [...pinnedMemories, ...matchedMemories].slice(0, topK);

  if (combined.length > 0) {
    const ids = combined.map((m) => m.id);
    void supabase
      .from("memories")
      .update({ last_used_at: new Date().toISOString() })
      .in("id", ids);
  }

  return {
    enabled: true,
    state,
    memories: combined,
  };
}
