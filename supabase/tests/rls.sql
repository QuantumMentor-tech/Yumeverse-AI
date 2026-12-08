-- RLS Verification Tests (runnable via `supabase test db` or psql)
begin;

-- Setup two test users in auth.users
insert into auth.users (id, email, raw_user_meta_data)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'alice@example.com', '{"display_name":"Alice","birthdate":"1995-05-10"}'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', 'bob@example.com', '{"display_name":"Bob","birthdate":"1992-08-15"}')
on conflict (id) do nothing;

-- Alice creates a private character, a mature public character, a soft-deleted character, a conversation, and a message
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', true);

insert into public.characters (id, creator_id, is_official, content_rating, name, age, personality, greeting, genres, visibility)
values
  ('cccccccc-cccc-4ccc-8ccc-ccccccccccc1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', false, 'general', 'Alice Secret', 25, 'Quiet, observant, and fiercely protective of her secrets.', 'Hello, stranger.', array['mystery'], 'private'),
  ('cccccccc-cccc-4ccc-8ccc-ccccccccccc2', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', false, 'mature', 'Alice Mature', 28, 'Bold, theatrical, and unapologetically dramatic in every scene.', 'Good evening.', array['romance'], 'public'),
  ('cccccccc-cccc-4ccc-8ccc-ccccccccccc3', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', false, 'general', 'Alice Deleted', 24, 'A character that will be soft-deleted right away.', 'Goodbye.', array['drama'], 'public');

update public.characters
set deleted_at = now()
where id = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc3';

insert into public.conversations (id, user_id, character_id, title)
values ('dddddddd-dddd-4ddd-8ddd-ddddddddddd1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', '11111111-1111-4111-8111-111111111101', 'Alice Chat');

insert into public.messages (id, conversation_id, role, content, turn_id)
values ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1', 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1', 'user', 'Hello there', 'ffffffff-ffff-4fff-8fff-fffffffffff1');

insert into public.user_character_state (user_id, character_id, relationship_stage, mood, relationship_note)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', '11111111-1111-4111-8111-111111111101', 'friend', 'curious', 'Met in the rain.');

insert into public.memories (id, user_id, character_id, content, type, importance, embedding)
values (
  '99999999-9999-4999-8999-999999999991',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  '11111111-1111-4111-8111-111111111101',
  'The user loves jazz music.',
  'preference',
  4,
  array_fill(0.01::real, array[1024])::vector(1024)
);

-- Switch to Bob (adult_mode = false by default)
select set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', true);

do $$
declare
  secret_count integer;
  mature_count integer;
  deleted_count integer;
  other_profile_count integer;
  other_conv_count integer;
  other_msg_count integer;
  other_state_count integer;
  other_mem_count integer;
  matched_mem_count integer;
  updated_rows integer;
begin
  select count(*) into secret_count from public.characters where id = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1';
  if secret_count <> 0 then
    raise exception 'RLS FAILURE: Bob could read Alice private character';
  end if;

  select count(*) into mature_count from public.characters where id = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2';
  if mature_count <> 0 then
    raise exception 'RLS FAILURE: Bob (adult_mode=false) could read mature character';
  end if;

  select count(*) into deleted_count from public.characters where id = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc3';
  if deleted_count <> 0 then
    raise exception 'RLS FAILURE: Soft-deleted character is visible';
  end if;

  -- Bob cannot edit Alice's character or an official character
  update public.characters set name = 'Hacked' where id = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2';
  get diagnostics updated_rows = row_count;
  if updated_rows <> 0 then
    raise exception 'RLS FAILURE: Bob could update Alice character';
  end if;

  update public.characters set name = 'Hacked' where id = '11111111-1111-4111-8111-111111111101';
  get diagnostics updated_rows = row_count;
  if updated_rows <> 0 then
    raise exception 'RLS FAILURE: Bob could update official character';
  end if;

  select count(*) into other_profile_count from public.profiles where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
  if other_profile_count <> 0 then
    raise exception 'RLS FAILURE: Bob could read Alice profile';
  end if;

  select count(*) into other_conv_count from public.conversations where id = 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1';
  if other_conv_count <> 0 then
    raise exception 'RLS FAILURE: Bob could read Alice conversation';
  end if;

  select count(*) into other_msg_count from public.messages where id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1';
  if other_msg_count <> 0 then
    raise exception 'RLS FAILURE: Bob could read Alice messages';
  end if;

  select count(*) into other_state_count from public.user_character_state where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
  if other_state_count <> 0 then
    raise exception 'RLS FAILURE: Bob could read Alice relationship state';
  end if;

  select count(*) into other_mem_count from public.memories where id = '99999999-9999-4999-8999-999999999991';
  if other_mem_count <> 0 then
    raise exception 'RLS FAILURE: Bob could read Alice memories';
  end if;

  select count(*) into matched_mem_count
  from public.match_memories(
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
    '11111111-1111-4111-8111-111111111101',
    array_fill(0.01::real, array[1024])::vector(1024),
    5,
    0.0
  );
  if matched_mem_count <> 0 then
    raise exception 'RLS FAILURE: Bob could match_memories for Alice';
  end if;

  -- Phase 5: Bob cannot escalate his own role or status
  begin
    update public.profiles set role = 'admin' where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2';
    raise exception 'RLS FAILURE: Bob could change his own role';
  exception when others then
    -- expected
  end;

  begin
    update public.profiles set status = 'banned' where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2';
    raise exception 'RLS FAILURE: Bob could change his own status';
  exception when others then
    -- expected
  end;

  -- Bob cannot read audit_log, escalations, image_scans, or moderation_actions
  if exists (select 1 from public.audit_log) then
    raise exception 'RLS FAILURE: Bob could read audit_log';
  end if;
  if exists (select 1 from public.escalations) then
    raise exception 'RLS FAILURE: Bob could read escalations';
  end if;
  if exists (select 1 from public.image_scans) then
    raise exception 'RLS FAILURE: Bob could read image_scans';
  end if;
  if exists (select 1 from public.moderation_actions) then
    raise exception 'RLS FAILURE: Bob could read moderation_actions';
  end if;

  -- Phase 6: Bob cannot read Alice's daily_usage, write his own, or read usage_events/daily_totals/system_settings
  if exists (select 1 from public.daily_usage where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1') then
    raise exception 'RLS FAILURE: Bob could read Alice daily_usage';
  end if;

  begin
    insert into public.daily_usage (user_id, usage_date, messages)
    values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', current_date, 0);
    raise exception 'RLS FAILURE: Bob could insert his own daily_usage';
  exception when others then
    -- expected
  end;

  if exists (select 1 from public.usage_events) then
    raise exception 'RLS FAILURE: Bob could read usage_events';
  end if;
  if exists (select 1 from public.daily_totals) then
    raise exception 'RLS FAILURE: Bob could read daily_totals';
  end if;
  if exists (select 1 from public.system_settings) then
    raise exception 'RLS FAILURE: Bob could read system_settings';
  end if;
end $$;

-- Phase 5: audit_log rejects UPDATE and DELETE even for postgres/service_role
reset role;
insert into public.audit_log (id, action, target_type, target_id)
values ('12121212-1212-4121-8121-121212121212', 'test_event', 'user', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1');

do $$
begin
  begin
    update public.audit_log set action = 'tampered' where id = '12121212-1212-4121-8121-121212121212';
    raise exception 'AUDIT FAILURE: audit_log allowed UPDATE';
  exception when others then
    -- expected
  end;

  begin
    delete from public.audit_log where id = '12121212-1212-4121-8121-121212121212';
    raise exception 'AUDIT FAILURE: audit_log allowed DELETE';
  exception when others then
    -- expected
  end;
end $$;

-- Bob enables adult_mode = true -> mature character becomes visible
update public.profiles set adult_mode = true where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2';

do $$
declare
  mature_count integer;
begin
  select count(*) into mature_count from public.characters where id = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2';
  if mature_count <> 1 then
    raise exception 'RLS FAILURE: Bob (adult_mode=true) could not read mature character';
  end if;
end $$;

rollback;
