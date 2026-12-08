-- Yumeverse Phase 5: Mature Mode Hardening, Moderation, Audit Log, Legal & Security

-- 1. EXTEND PROFILES
alter table public.profiles
  add column if not exists role text not null default 'user'
    check (role in ('user', 'moderator', 'admin')),
  add column if not exists status text not null default 'active'
    check (status in ('active', 'suspended', 'banned')),
  add column if not exists status_reason text null,
  add column if not exists status_until timestamptz null,
  add column if not exists adult_mode_confirmed_at timestamptz null,
  add column if not exists terms_version_accepted text null,
  add column if not exists terms_accepted_at timestamptz null,
  add column if not exists warning_message text null,
  add column if not exists age_verified_at timestamptz null,
  add column if not exists age_verification_provider text null;

-- Protect privileged profile columns from client-side updates (authenticated role)
create or replace function public.protect_profile_privileged_columns()
returns trigger
language plpgsql
as $$
begin
  if current_setting('role', true) = 'authenticated' then
    if new.role is distinct from old.role
      or new.status is distinct from old.status
      or new.status_reason is distinct from old.status_reason
      or new.status_until is distinct from old.status_until
      or new.adult_mode_confirmed_at is distinct from old.adult_mode_confirmed_at
      or new.terms_version_accepted is distinct from old.terms_version_accepted
      or new.terms_accepted_at is distinct from old.terms_accepted_at
      or new.age_verified_at is distinct from old.age_verified_at
      or new.age_verification_provider is distinct from old.age_verification_provider
    then
      raise exception 'Insufficient privileges to modify protected profile fields';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_columns on public.profiles;
create trigger trg_protect_profile_columns
  before update on public.profiles
  for each row execute function public.protect_profile_privileged_columns();

-- 2. HELPER FUNCTIONS
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role in ('moderator', 'admin')
      and status = 'active'
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role = 'admin'
      and status = 'active'
  );
$$;

-- 3. EXTEND CHARACTERS WITH MODERATION_STATUS
alter table public.characters
  add column if not exists moderation_status text not null default 'visible'
    check (moderation_status in ('visible', 'hidden', 'removed'));

drop policy if exists "Read non-deleted characters respecting visibility and adult_mode" on public.characters;
create policy "Read non-deleted characters respecting visibility, moderation, and adult_mode"
  on public.characters
  for select
  to anon, authenticated
  using (
    deleted_at is null
    and (
      moderation_status = 'visible'
      or (auth.uid() is not null and auth.uid() = creator_id)
      or public.is_staff()
    )
    and (
      visibility = 'public'
      or (auth.uid() is not null and auth.uid() = creator_id)
      or public.is_staff()
    )
    and (
      content_rating = 'general'
      or public.is_staff()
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

-- 4. EXTEND REPORTS
alter table public.reports
  add column if not exists status text not null default 'open'
    check (status in ('open', 'in_review', 'actioned', 'dismissed')),
  add column if not exists priority smallint not null default 3,
  add column if not exists assigned_to uuid null references public.profiles(id) on delete set null,
  add column if not exists resolution_note text null,
  add column if not exists resolved_at timestamptz null;

create or replace function public.set_report_priority()
returns trigger
language plpgsql
as $$
begin
  if new.reason ~* '(minor|underage|child|childlike|csam|loli|shota)' then
    new.priority := 1;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_set_report_priority on public.reports;
create trigger trg_set_report_priority
  before insert on public.reports
  for each row execute function public.set_report_priority();

create policy "Staff can read and update reports"
  on public.reports
  for all
  to authenticated
  using (public.is_staff())
  with check (public.is_staff());

-- 5. MODERATION ACTIONS
create table if not exists public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  case_report_id uuid null references public.reports(id) on delete set null,
  actor_id uuid not null references public.profiles(id) on delete restrict,
  target_type text not null check (target_type in ('character', 'avatar', 'message', 'user', 'conversation')),
  target_id uuid not null,
  action text not null check (action in ('dismiss', 'hide', 'remove', 'warn', 'suspend', 'ban', 'unban', 'restore')),
  reason text not null,
  created_at timestamptz not null default now()
);

alter table public.moderation_actions enable row level security;

create policy "Staff can read moderation_actions"
  on public.moderation_actions
  for select
  to authenticated
  using (public.is_staff());

create policy "Staff can insert moderation_actions"
  on public.moderation_actions
  for insert
  to authenticated
  with check (public.is_staff() and auth.uid() = actor_id);

-- 6. AUDIT LOG (APPEND-ONLY FOR ALL ROLES)
create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid null references public.profiles(id) on delete set null,
  action text not null,
  target_type text not null,
  target_id text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.audit_log enable row level security;

create policy "Admins can read audit_log"
  on public.audit_log
  for select
  to authenticated
  using (public.is_admin());

create or replace function public.prevent_audit_log_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'audit_log is append-only; updates and deletes are forbidden';
end;
$$;

drop trigger if exists trg_audit_log_immutable on public.audit_log;
create trigger trg_audit_log_immutable
  before update or delete on public.audit_log
  for each row execute function public.prevent_audit_log_mutation();

-- 7. IMAGE SCANS
create table if not exists public.image_scans (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  storage_path text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'needs_review')),
  categories jsonb not null default '{}'::jsonb,
  provider text not null default 'none',
  created_at timestamptz not null default now(),
  reviewed_by uuid null references public.profiles(id) on delete set null,
  reviewed_at timestamptz null
);

alter table public.image_scans enable row level security;

create policy "Staff can read and update image_scans"
  on public.image_scans
  for all
  to authenticated
  using (public.is_staff())
  with check (public.is_staff());

-- 8. ESCALATIONS (ADMIN & SERVICE ROLE ONLY)
create table if not exists public.escalations (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('csam_hash_match', 'minor_content', 'legal_request', 'other')),
  reference_type text not null,
  reference_id text not null,
  owner_id uuid null references public.profiles(id) on delete set null,
  status text not null default 'open' check (status in ('open', 'handled')),
  created_at timestamptz not null default now(),
  handled_by uuid null references public.profiles(id) on delete set null,
  handled_at timestamptz null,
  notes text null
);

alter table public.escalations enable row level security;

create policy "Admins can read and update escalations"
  on public.escalations
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 9. LEGAL ACCEPTANCES
create table if not exists public.legal_acceptances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  document text not null check (document in ('terms', 'privacy', 'adult_mode')),
  version text not null,
  accepted_at timestamptz not null default now(),
  ip_hash text null
);

alter table public.legal_acceptances enable row level security;

create policy "Users can read their own legal_acceptances"
  on public.legal_acceptances
  for select
  to authenticated
  using (auth.uid() = user_id);

-- 10. DMCA NOTICES
create table if not exists public.dmca_notices (
  id uuid primary key default gen_random_uuid(),
  claimant_name text not null,
  claimant_email text not null,
  work_description text not null,
  infringing_url text not null,
  statement_good_faith boolean not null,
  statement_accuracy boolean not null,
  signature text not null,
  status text not null default 'open' check (status in ('open', 'takedown', 'counter_notice', 'closed')),
  created_at timestamptz not null default now()
);

alter table public.dmca_notices enable row level security;

create policy "Admins can read and update dmca_notices"
  on public.dmca_notices
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 11. DATA REQUESTS
create table if not exists public.data_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('export', 'delete')),
  status text not null default 'pending' check (status in ('pending', 'completed', 'failed')),
  created_at timestamptz not null default now(),
  completed_at timestamptz null
);

alter table public.data_requests enable row level security;

create policy "Users can view their own data_requests"
  on public.data_requests
  for select
  to authenticated
  using (auth.uid() = user_id);

-- 12. APPEALS
create table if not exists public.appeals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  moderation_action_id uuid null references public.moderation_actions(id) on delete set null,
  reason text not null check (char_length(reason) between 1 and 1000),
  status text not null default 'open' check (status in ('open', 'upheld', 'reversed')),
  admin_note text null,
  reviewed_by uuid null references public.profiles(id) on delete set null,
  reviewed_at timestamptz null,
  created_at timestamptz not null default now()
);

alter table public.appeals enable row level security;

create policy "Users can view and create own appeals"
  on public.appeals
  for select
  to authenticated
  using (auth.uid() = user_id or public.is_admin());

create policy "Users can submit appeals"
  on public.appeals
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Admins can update appeals"
  on public.appeals
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 13. PRIVATE QUARANTINE & EXPORT BUCKETS
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars-pending', 'avatars-pending', false, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('data-exports', 'data-exports', false, 52428800, array['application/json'])
on conflict (id) do nothing;
