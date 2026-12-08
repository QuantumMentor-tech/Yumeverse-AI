-- Yumeverse Phase 4: Memory, Embeddings (pgvector), Relationship State & Consistency

create extension if not exists vector;

-- 1. USER CHARACTER STATE
create table if not exists public.user_character_state (
  user_id uuid not null references public.profiles(id) on delete cascade,
  character_id uuid not null references public.characters(id) on delete cascade,
  memory_enabled boolean not null default true,
  relationship_stage text not null default 'stranger'
    check (relationship_stage in ('stranger', 'acquaintance', 'friend', 'close', 'partner', 'estranged')),
  mood text not null default '' check (char_length(mood) <= 60),
  relationship_note text not null default '' check (char_length(relationship_note) <= 300),
  messages_since_extraction integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, character_id)
);

alter table public.user_character_state enable row level security;

create policy "Users can view their own character state"
  on public.user_character_state
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Users can insert their own character state"
  on public.user_character_state
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users can update their own character state"
  on public.user_character_state
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own character state"
  on public.user_character_state
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- 2. MEMORIES
create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  character_id uuid not null references public.characters(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 300),
  type text not null check (type in ('fact', 'preference', 'event', 'promise', 'relationship')),
  importance smallint not null check (importance between 1 and 5),
  pinned boolean not null default false,
  embedding vector(1024) null,
  source_conversation_id uuid null references public.conversations(id) on delete set null,
  last_used_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.memories enable row level security;

create policy "Users can view their own memories"
  on public.memories
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Users can insert their own memories"
  on public.memories
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users can update their own memories"
  on public.memories
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own memories"
  on public.memories
  for delete
  to authenticated
  using (auth.uid() = user_id);

create index if not exists idx_memories_user_character
  on public.memories (user_id, character_id);

create index if not exists idx_memories_embedding_hnsw
  on public.memories using hnsw (embedding vector_cosine_ops);

-- 3. MEMORY JOBS (service role only; no client access)
create table if not exists public.memory_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  character_id uuid not null references public.characters(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'processing', 'done', 'failed')),
  attempts smallint not null default 0,
  created_at timestamptz not null default now(),
  finished_at timestamptz null
);

alter table public.memory_jobs enable row level security;

create unique index if not exists idx_memory_jobs_one_pending_per_conv
  on public.memory_jobs (conversation_id)
  where status = 'pending';

create index if not exists idx_memory_jobs_status_created
  on public.memory_jobs (status, created_at);

-- 4. CONSISTENCY EVENTS (service role only; no text stored)
create table if not exists public.consistency_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,
  created_at timestamptz not null default now()
);

alter table public.consistency_events enable row level security;

-- 5. MESSAGES METADATA COLUMN (retrieved memory IDs per assistant reply)
alter table public.messages
  add column if not exists metadata jsonb not null default '{}'::jsonb;

-- 6. MATCH MEMORIES FUNCTION (SECURITY INVOKER so RLS applies)
create or replace function public.match_memories(
  p_user uuid,
  p_character uuid,
  p_embedding vector(1024),
  p_k int,
  p_min_similarity float
)
returns table (
  id uuid,
  content text,
  type text,
  importance smallint,
  pinned boolean,
  last_used_at timestamptz,
  created_at timestamptz,
  similarity float
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    m.id,
    m.content,
    m.type,
    m.importance,
    m.pinned,
    m.last_used_at,
    m.created_at,
    1 - (m.embedding <=> p_embedding) as similarity
  from public.memories m
  where m.user_id = p_user
    and m.character_id = p_character
    and m.embedding is not null
    and 1 - (m.embedding <=> p_embedding) >= p_min_similarity
  order by m.embedding <=> p_embedding asc
  limit p_k;
$$;
