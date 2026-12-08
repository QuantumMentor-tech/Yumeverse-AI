# Yumeverse Architecture

```mermaid
flowchart LR
  User["Browser / PWA (Next.js App Router)"] -->|HTTPS + Cookies| MW["middleware.ts (Session, Maintenance, X-Robots-Tag)"]
  MW --> Pages["App Pages & SSR Routes"]
  MW --> API["API Route Handlers (/api/*)"]
  API --> Safety["Safety Layer (Policy, Classifier, Image/Hash Scan)"]
  API --> Usage["Sustainability (Quota, Cost, Budget Guard, Abuse)"]
  Usage --> Redis["Redis (Sliding Limiter, Atomic Quotas, 60s Browse Cache)"]
  API --> DB["Supabase Postgres + RLS + pgvector"]
  API --> LLM["OpenAI-Compatible LLM (/chat/completions SSE)"]
  API --> Emb["OpenAI-Compatible Embeddings (/embeddings)"]
  API --> Err["Error Reporter (Scrubbed)"]
```

## Modules
- **App Router & UI (`app/`, `components/`)**: Server-rendered pages, Theme system (`System`/`Dark`/`Light` cookie), Onboarding, Chat Workspace (RAF-batched SSE streaming + windowing), Character Creator, Settings, Help, and Admin Moderation/Usage dashboards.
- **Safety & Policy (`lib/safety/`)**: Age gate (18+), adult-mode confirmation, minor/CSAM/non-consensual/real-person hard blocks, self-harm crisis responses, fail-closed image & hash moderation, and server-enforced content policy.
- **LLM & Consistency (`lib/llm/`)**: Fetch-based OpenAI-compatible SSE client with circuit breaker, rolling summaries, and character voice/length consistency guards.
- **Memory (`lib/memory/`)**: pgvector-backed durable user-character memories, async extraction jobs, and user memory controls.
- **Sustainability & Ops (`lib/usage/`, `lib/redis/`, `lib/ops/`)**: Redis sliding-window limiter with 50% in-memory fallback, daily quotas, cost tracking, `conserve`/`at_capacity` budget degradation, kill switches, invite-only codes, and 15s graceful shutdown.
