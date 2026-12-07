-- Yumeverse Phase 2: Conversations, Messages, and Safety Events
-- Compatible with both local Supabase CLI and hosted Supabase projects.

-- 1. CONVERSATIONS
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  character_id uuid not null references public.characters(id) on delete cascade,
  title text,
  summary text not null default '',
  summary_through_message_id uuid null,
  scenario_override text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.conversations enable row level security;

create policy "Users can view their own conversations"
  on public.conversations
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Users can create their own conversations"
  on public.conversations
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users can update their own conversations"
  on public.conversations
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own conversations"
  on public.conversations
  for delete
  to authenticated
  using (auth.uid() = user_id);

create index if not exists idx_conversations_user_updated_desc
  on public.conversations (user_id, updated_at desc);

-- 2. MESSAGES
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  turn_id uuid not null,
  is_selected boolean not null default true,
  token_estimate integer,
  created_at timestamptz not null default now()
);

alter table public.messages enable row level security;

create policy "Users can view messages in their own conversations"
  on public.messages
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.conversations c
      where c.id = conversation_id
        and c.user_id = auth.uid()
    )
  );

create policy "Users can insert messages in their own conversations"
  on public.messages
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.conversations c
      where c.id = conversation_id
        and c.user_id = auth.uid()
    )
  );

create policy "Users can update messages in their own conversations"
  on public.messages
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.conversations c
      where c.id = conversation_id
        and c.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.conversations c
      where c.id = conversation_id
        and c.user_id = auth.uid()
    )
  );

create policy "Users can delete messages in their own conversations"
  on public.messages
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.conversations c
      where c.id = conversation_id
        and c.user_id = auth.uid()
    )
  );

create index if not exists idx_messages_conversation_created_at
  on public.messages (conversation_id, created_at);

create index if not exists idx_messages_conversation_turn_id
  on public.messages (conversation_id, turn_id);

-- 3. SAFETY EVENTS (no client access; server service role only)
create table if not exists public.safety_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  category text not null,
  created_at timestamptz not null default now()
);

alter table public.safety_events enable row level security;

-- 4. TRIGGERS
create or replace function public.handle_message_inserted()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.conversations
  set updated_at = now()
  where id = new.conversation_id;

  return new;
end;
$$;

drop trigger if exists on_message_inserted on public.messages;
create trigger on_message_inserted
  after insert on public.messages
  for each row execute function public.handle_message_inserted();

create or replace function public.handle_conversation_created()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.characters
  set chat_count = chat_count + 1
  where id = new.character_id;

  return new;
end;
$$;

drop trigger if exists on_conversation_created on public.conversations;
create trigger on_conversation_created
  after insert on public.conversations
  for each row execute function public.handle_conversation_created();
