# Yumeverse Performance & Database Tuning Report

## 1. Optimizations Applied (Phase 7)
- **RAF-batched streaming**: `ChatWorkspace` batches SSE token chunks into a single `requestAnimationFrame` state update instead of re-rendering per SSE chunk.
- **Zero-dependency message windowing**: Conversations render the latest 80 messages by default with an on-demand `"Show earlier messages"` control, keeping DOM node count bounded on long chats without external virtualization libraries.
- **Dynamic imports**: Heavy optional UI such as `OnboardingSheet` (`components/features/home-browse.tsx`) and `MemorySheet` (`components/features/chat-workspace.tsx`) are loaded with `next/dynamic(..., { ssr: false })`.
- **Fonts & Layout Stability**: `Inter` and `Sora` load via `next/font/google` with `subsets: ["latin"]` and `display: "swap"` to prevent CLS (`< 0.05`).
- **Static Asset & Browse Caching**: `next.config.mjs` sets immutable cache headers on `/_next/static/*`, and `lib/characters/cache.ts` caches policy-scoped public browse/detail queries in Redis for 60s.

## 2. Bundle Size Baseline (from `next build`)
- Shared First Load JS: `87.3 kB`
- `/` (Home / Landing): `226 kB` (dynamic due to auth/policy check + browse grid)
- `/chat/[conversationId]`: `153 kB`
- `/create` & `/character/[id]/edit`: `162 kB`
- `/settings`: `142 kB`
- `/help`, `/terms`, `/privacy`, `/offline`: `107–138 kB`

*(Live Lighthouse mobile scores for Landing `>= 90`, Home `>= 90`, and Chat `>= 85` are pending execution against a running Docker/Supabase/Redis stack.)*

## 3. Slow-Query Indexes & Production Pooling
Added in [0007_phase7_polish_and_ops.sql](file:///d:/App%20Winrar%20Files/Yumeverse%20Ai%20Chat%20(working)/supabase/migrations/0007_phase7_polish_and_ops.sql):
- `idx_characters_public_browse` on `characters(is_public, content_rating, chat_count DESC) WHERE deleted_at IS NULL`
- `idx_messages_selected_turn` on `messages(conversation_id, is_selected, created_at) WHERE is_selected = true`

### Recommended Production Connection Pooling (Supabase / PgBouncer)
- **App / Serverless API routes**: Use Supabase **Transaction Pooler** (port `6543`, `pgbouncer=true`) for all short-lived SSR/API queries.
- **Migrations & `rls-audit.ts`**: Use the **Direct / Session** connection (port `5432`) when applying DDL migrations (`supabase db push`).
- **Pool sizing**: Cap serverless concurrency so total Postgres connections stay under the hosted plan limit (e.g. `max_client_conn` via Supavisor transaction mode).
