-- Yumeverse Phase 3: Character System V2, Genres, Avatars Storage, and Conversation Events

-- 1. GENRES LOOKUP TABLE
create table if not exists public.genres (
  slug text primary key,
  label text not null,
  sort_order integer not null default 0
);

alter table public.genres enable row level security;

create policy "Anyone can read genres"
  on public.genres
  for select
  to anon, authenticated
  using (true);

insert into public.genres (slug, label, sort_order) values
  ('romance', 'Romance', 1),
  ('fantasy', 'Fantasy', 2),
  ('slice-of-life', 'Slice of Life', 3),
  ('school', 'School', 4),
  ('isekai', 'Isekai', 5),
  ('sci-fi', 'Sci-Fi', 6),
  ('horror', 'Horror', 7),
  ('comedy', 'Comedy', 8),
  ('adventure', 'Adventure', 9),
  ('mystery', 'Mystery', 10),
  ('drama', 'Drama', 11),
  ('action', 'Action', 12),
  ('supernatural', 'Supernatural', 13),
  ('historical', 'Historical', 14),
  ('villain', 'Villain', 15),
  ('enemies-to-lovers', 'Enemies to Lovers', 16)
on conflict (slug) do update
  set label = excluded.label,
      sort_order = excluded.sort_order;

-- 2. ALTER CHARACTERS TABLE
alter table public.characters
  add column if not exists example_dialogues jsonb not null default '[]'::jsonb,
  add column if not exists alternate_greetings text[] not null default '{}',
  add column if not exists content_rating text not null default 'general',
  add column if not exists is_official boolean not null default false,
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists deleted_at timestamptz null;

-- Normalize any Phase 1 Title-Case genres on existing rows to canonical slugs
update public.characters
set genres = array(
  select distinct case lower(g)
    when 'sci-fi' then 'sci-fi'
    when 'cyberpunk' then 'sci-fi'
    when 'slice of life' then 'slice-of-life'
    when 'dark fantasy' then 'supernatural'
    when 'thriller' then 'mystery'
    when 'enemies to lovers' then 'enemies-to-lovers'
    else lower(replace(g, ' ', '-'))
  end
  from unnest(genres) as g
)
where cardinality(genres) > 0;

-- Mark existing creator_id IS NULL rows as official
update public.characters
set is_official = true
where creator_id is null;

alter table public.characters
  drop constraint if exists characters_age_check,
  add constraint characters_age_check check (age >= 18 and age <= 9999);

alter table public.characters
  drop constraint if exists characters_content_rating_check,
  add constraint characters_content_rating_check check (content_rating in ('general', 'mature'));

alter table public.characters
  drop constraint if exists characters_name_len_check,
  add constraint characters_name_len_check check (char_length(name) between 1 and 50);

alter table public.characters
  drop constraint if exists characters_tagline_len_check,
  add constraint characters_tagline_len_check check (tagline is null or char_length(tagline) <= 120);

alter table public.characters
  drop constraint if exists characters_personality_len_check,
  add constraint characters_personality_len_check check (personality is null or char_length(personality) between 20 and 2000);

alter table public.characters
  drop constraint if exists characters_backstory_len_check,
  add constraint characters_backstory_len_check check (backstory is null or char_length(backstory) <= 3000);

alter table public.characters
  drop constraint if exists characters_speaking_style_len_check,
  add constraint characters_speaking_style_len_check check (speaking_style is null or char_length(speaking_style) <= 500);

alter table public.characters
  drop constraint if exists characters_greeting_len_check,
  add constraint characters_greeting_len_check check (greeting is null or char_length(greeting) between 1 and 1500);

alter table public.characters
  drop constraint if exists characters_scenario_len_check,
  add constraint characters_scenario_len_check check (scenario is null or char_length(scenario) <= 1000);

alter table public.characters
  drop constraint if exists characters_genres_max_check,
  add constraint characters_genres_max_check check (cardinality(genres) <= 5);

alter table public.characters
  drop constraint if exists characters_example_dialogues_check,
  add constraint characters_example_dialogues_check check (
    jsonb_typeof(example_dialogues) = 'array'
    and jsonb_array_length(example_dialogues) <= 5
  );

alter table public.characters
  drop constraint if exists characters_alternate_greetings_max_check,
  add constraint characters_alternate_greetings_max_check check (cardinality(alternate_greetings) <= 3);

-- Trigger: enforce characters.genres exist in public.genres
create or replace function public.validate_character_genres()
returns trigger
language plpgsql
as $$
declare
  invalid_slug text;
begin
  if new.genres is not null and cardinality(new.genres) > 0 then
    select g into invalid_slug
    from unnest(new.genres) as g
    where not exists (select 1 from public.genres where slug = g)
    limit 1;

    if invalid_slug is not null then
      raise exception 'Invalid genre slug: %', invalid_slug;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists check_character_genres on public.characters;
create trigger check_character_genres
  before insert or update on public.characters
  for each row execute function public.validate_character_genres();

-- Trigger: update updated_at on characters
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists on_character_updated on public.characters;
create trigger on_character_updated
  before update on public.characters
  for each row execute function public.set_updated_at();

-- 3. UPDATED RLS POLICIES FOR CHARACTERS
drop policy if exists "Anyone can read public characters and creators can read own private characters" on public.characters;
drop policy if exists "Authenticated users can create their own characters" on public.characters;
drop policy if exists "Creators can update their own characters" on public.characters;
drop policy if exists "Creators can delete their own characters" on public.characters;

create policy "Read non-deleted characters respecting visibility and adult_mode"
  on public.characters
  for select
  to anon, authenticated
  using (
    deleted_at is null
    and (
      visibility = 'public'
      or (auth.uid() is not null and auth.uid() = creator_id)
    )
    and (
      content_rating = 'general'
      or (
        auth.uid() is not null
        and exists (
          select 1
          from public.profiles p
          where p.id = auth.uid()
            and p.adult_mode = true
        )
      )
    )
  );

create policy "Creators can insert non-official characters"
  on public.characters
  for insert
  to authenticated
  with check (
    creator_id is not null
    and auth.uid() = creator_id
    and is_official = false
  );

create policy "Creators can update or soft-delete own non-official characters"
  on public.characters
  for update
  to authenticated
  using (
    creator_id is not null
    and auth.uid() = creator_id
    and is_official = false
    and deleted_at is null
  )
  with check (
    creator_id is not null
    and auth.uid() = creator_id
    and is_official = false
  );

create policy "Creators can delete own non-official characters"
  on public.characters
  for delete
  to authenticated
  using (
    creator_id is not null
    and auth.uid() = creator_id
    and is_official = false
  );

-- 4. CONVERSATION EVENTS (UI-only scene switch notes, never sent to LLM)
create table if not exists public.conversation_events (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  event_type text not null,
  label text not null,
  created_at timestamptz not null default now()
);

alter table public.conversation_events enable row level security;

create policy "Users can view events in their own conversations"
  on public.conversation_events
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

create policy "Users can insert events in their own conversations"
  on public.conversation_events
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

-- 5. REPORTS: ONE REPORT PER USER PER TARGET
create unique index if not exists idx_reports_unique_user_target
  on public.reports (reporter_id, target_type, target_id);

-- 6. AVATARS STORAGE BUCKET & POLICIES
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = true,
      file_size_limit = 2097152,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "Public read access for avatars" on storage.objects;
drop policy if exists "Users can upload avatars to own folder" on storage.objects;
drop policy if exists "Users can update avatars in own folder" on storage.objects;
drop policy if exists "Users can delete avatars in own folder" on storage.objects;

create policy "Public read access for avatars"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'avatars');

create policy "Users can upload avatars to own folder"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users can update avatars in own folder"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users can delete avatars in own folder"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
