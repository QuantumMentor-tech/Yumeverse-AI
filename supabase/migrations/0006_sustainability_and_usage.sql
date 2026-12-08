-- Yumeverse Phase 6: Free-Tier Sustainability, Usage, Cost Tracking & System Settings

-- 1. DAILY USAGE (per-user UTC daily counters & cost)
create table if not exists public.daily_usage (
  user_id uuid not null references public.profiles(id) on delete cascade,
  usage_date date not null default ((now() at time zone 'UTC')::date),
  messages integer not null default 0,
  regenerations integer not null default 0,
  drafts integer not null default 0,
  input_tokens bigint not null default 0,
  output_tokens bigint not null default 0,
  embedding_tokens bigint not null default 0,
  cost_usd numeric(12, 6) not null default 0,
  primary key (user_id, usage_date)
);

alter table public.daily_usage enable row level security;

create policy "Users can read their own daily_usage"
  on public.daily_usage
  for select
  to authenticated
  using (auth.uid() = user_id);

-- 2. USAGE EVENTS (service role only; no content columns)
create table if not exists public.usage_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid null references public.profiles(id) on delete set null,
  kind text not null check (kind in ('chat', 'regenerate', 'continue', 'draft', 'summary', 'extraction', 'embedding')),
  model text not null default '',
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  cost_usd numeric(12, 6) not null default 0,
  latency_ms integer not null default 0,
  status text not null check (status in ('ok', 'error', 'aborted', 'blocked')),
  error_code text null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.usage_events enable row level security;

create index if not exists idx_usage_events_created_at
  on public.usage_events (created_at desc);

create index if not exists idx_usage_events_user_created
  on public.usage_events (user_id, created_at desc);

-- 3. DAILY TOTALS (admin read only)
create table if not exists public.daily_totals (
  usage_date date primary key,
  total_cost_usd numeric(12, 6) not null default 0,
  total_messages integer not null default 0,
  active_users integer not null default 0,
  error_count integer not null default 0,
  p50_latency_ms integer not null default 0,
  p95_latency_ms integer not null default 0,
  mode_at_close text not null default 'normal'
);

alter table public.daily_totals enable row level security;

create policy "Admins can read daily_totals"
  on public.daily_totals
  for select
  to authenticated
  using (public.is_admin());

-- 4. SYSTEM SETTINGS (admin read/write only)
create table if not exists public.system_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_by uuid null references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.system_settings enable row level security;

create policy "Admins can manage system_settings"
  on public.system_settings
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 5. RETENTION CLEANUP FUNCTION
create or replace function public.cleanup_old_usage_events(retention_days integer default 90)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  deleted_count integer;
begin
  delete from public.usage_events
  where created_at < now() - make_interval(days => retention_days);
  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$;

-- 6. QUERY PLAN OPTIMIZATION INDEXES (Task 6.7)
create index if not exists idx_characters_browse_popular
  on public.characters (moderation_status, visibility, content_rating, chat_count desc)
  where deleted_at is null;

create index if not exists idx_reports_queue_priority
  on public.reports (status, priority asc, created_at asc);
