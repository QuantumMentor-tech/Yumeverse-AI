# Yumeverse Memory Pipeline

## Overview
Yumeverse maintains durable third-person memories and a slow-moving relationship state per `(user_id, character_id)` pair across conversations.

## Pipeline Flow
1. **Trigger & Job Queue (`lib/memory/jobs.ts`)**
   - After each assistant reply is saved, `messages_since_extraction` increments on `user_character_state`.
   - When it reaches `MEMORY_EXTRACT_EVERY_N_USER_MESSAGES` (default `10`) or when rolling summarization triggers, one `pending` row is inserted into `memory_jobs` (enforced by a unique partial index per conversation).
   - Extraction never runs inside the SSE streaming response; `/api/internal/memory-worker` processes jobs asynchronously (max 3 attempts).

2. **Extraction, Filtering & Dedupe (`lib/memory/extract.ts`, `lib/memory/sensitive.ts`)**
   - Skips if `memory_enabled = false` or fewer than 4 unextracted messages exist.
   - Calls the LLM (`temperature: 0.2`, `maxTokens: 500`) to produce up to 8 short third-person notes (`max 200 chars`) and a relationship update.
   - **Mandatory Pre-Save Filters**:
     - `checkInput` safety check (`MINOR_SEXUAL` / `REAL_PERSON_SEXUAL` dropped silently, category logged to `safety_events`).
     - Sensitive personal data filter (`lib/memory/sensitive.ts`): drops emails, phone numbers, card digits, passwords, government IDs, and home addresses.
     - Instruction-injection filter: drops commands aimed at overriding system behavior.
   - **Dedupe & Cap**: Merges candidates with cosine similarity `>= 0.92` (`importance` bumped by +1 up to 5) and evicts lowest-importance, oldest, non-pinned rows above `MEMORY_MAX_PER_PAIR` (`200`).
   - **Relationship Stage**: Advances or retreats by at most 1 step per run (except `estranged`).

3. **Retrieval & Fallbacks (`lib/memory/retrieve.ts`)**
   - Embeds the latest user + assistant turn (capped at 600 chars, 3s timeout) and queries `match_memories` (`SECURITY INVOKER`, `k = MEMORY_TOP_K * 2`, `min_similarity = 0.25`).
   - Re-ranks using `0.7 * similarity + 0.2 * (importance / 5) + 0.1 * recencyScore` (30-day decay), always keeping up to 3 pinned memories first.
   - **Fallback**: If embeddings fail or time out, falls back to pinned + recent high-importance memories. Chat never fails due to memory errors.
