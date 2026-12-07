-- RLS Verification Tests (runnable via `supabase test db` or psql)
begin;

-- Setup two test users in auth.users
insert into auth.users (id, email, raw_user_meta_data)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'alice@example.com', '{"display_name":"Alice","birthdate":"1995-05-10"}'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', 'bob@example.com', '{"display_name":"Bob","birthdate":"1992-08-15"}')
on conflict (id) do nothing;

-- Alice creates a private character, a conversation, and a message
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', true);

insert into public.characters (id, creator_id, name, age, visibility)
values ('cccccccc-cccc-4ccc-8ccc-ccccccccccc1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'Alice Secret', 25, 'private');

insert into public.conversations (id, user_id, character_id, title)
values ('dddddddd-dddd-4ddd-8ddd-ddddddddddd1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', '11111111-1111-4111-8111-111111111101', 'Alice Chat');

insert into public.messages (id, conversation_id, role, content, turn_id)
values ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1', 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1', 'user', 'Hello there', 'ffffffff-ffff-4fff-8fff-fffffffffff1');

-- Switch to Bob: Bob MUST NOT see Alice's private character, profile, conversation, or messages
select set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', true);

do $$
declare
  secret_count integer;
  other_profile_count integer;
  other_conv_count integer;
  other_msg_count integer;
begin
  select count(*) into secret_count
  from public.characters
  where id = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1';

  if secret_count <> 0 then
    raise exception 'RLS FAILURE: Bob could read Alice private character';
  end if;

  select count(*) into other_profile_count
  from public.profiles
  where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';

  if other_profile_count <> 0 then
    raise exception 'RLS FAILURE: Bob could read Alice profile';
  end if;

  select count(*) into other_conv_count
  from public.conversations
  where id = 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1';

  if other_conv_count <> 0 then
    raise exception 'RLS FAILURE: Bob could read Alice conversation';
  end if;

  select count(*) into other_msg_count
  from public.messages
  where id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1';

  if other_msg_count <> 0 then
    raise exception 'RLS FAILURE: Bob could read Alice messages';
  end if;
end $$;

rollback;
