-- Yumeverse Phase 1 Initial Schema
-- Compatible with both local Supabase CLI and hosted Supabase projects.

-- 1. PROFILES
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  birthdate date null,
  adult_mode boolean not null default false,
  created_at timestamptz not null default now(),
  constraint profiles_adult_birthdate_check
    check (birthdate is null or birthdate <= (current_date - interval '18 years')::date)
);

alter table public.profiles enable row level security;

create policy "Users can view their own profile"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Users can insert their own profile"
  on public.profiles
  for insert
  to authenticated
  with check (auth.uid() = id);

-- Automatically create a profile row when a new auth.users row is created.
-- Using a SECURITY DEFINER trigger ensures profiles are created atomically
-- for both email+password signups (even before email confirmation) and OAuth signups.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  raw_birthdate text;
  parsed_birthdate date;
  raw_display_name text;
begin
  raw_birthdate := new.raw_user_meta_data ->> 'birthdate';
  if raw_birthdate is not null and raw_birthdate <> '' then
    parsed_birthdate := raw_birthdate::date;
  else
    parsed_birthdate := null;
  end if;

  raw_display_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    split_part(coalesce(new.email, 'user'), '@', 1)
  );

  insert into public.profiles (id, display_name, avatar_url, birthdate)
  values (
    new.id,
    raw_display_name,
    new.raw_user_meta_data ->> 'avatar_url',
    parsed_birthdate
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. CHARACTERS
create table if not exists public.characters (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid null references auth.users(id) on delete set null,
  name text not null,
  tagline text,
  avatar_url text,
  personality text,
  backstory text,
  speaking_style text,
  greeting text,
  scenario text,
  age integer not null check (age >= 18),
  genres text[] not null default '{}',
  visibility text not null default 'public' check (visibility in ('public', 'private')),
  chat_count integer not null default 0,
  created_at timestamptz not null default now(),
  fts tsvector generated always as (
    to_tsvector('english', coalesce(name, '') || ' ' || coalesce(tagline, ''))
  ) stored
);

alter table public.characters enable row level security;

create policy "Anyone can read public characters and creators can read own private characters"
  on public.characters
  for select
  to anon, authenticated
  using (
    visibility = 'public'
    or (auth.uid() is not null and auth.uid() = creator_id)
  );

create policy "Authenticated users can create their own characters"
  on public.characters
  for insert
  to authenticated
  with check (
    creator_id is not null
    and auth.uid() = creator_id
  );

create policy "Creators can update their own characters"
  on public.characters
  for update
  to authenticated
  using (
    creator_id is not null
    and auth.uid() = creator_id
  )
  with check (
    creator_id is not null
    and auth.uid() = creator_id
  );

create policy "Creators can delete their own characters"
  on public.characters
  for delete
  to authenticated
  using (
    creator_id is not null
    and auth.uid() = creator_id
  );

-- Indexes for characters
create index if not exists idx_characters_genres
  on public.characters using gin (genres);

create index if not exists idx_characters_created_at_desc
  on public.characters (created_at desc);

create index if not exists idx_characters_fts
  on public.characters using gin (fts);

-- 3. REPORTS
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  target_type text not null,
  target_id uuid not null,
  reason text not null,
  created_at timestamptz not null default now()
);

alter table public.reports enable row level security;

create policy "Users can create reports as themselves"
  on public.reports
  for insert
  to authenticated
  with check (auth.uid() = reporter_id);

create policy "Users can read their own reports"
  on public.reports
  for select
  to authenticated
  using (auth.uid() = reporter_id);
