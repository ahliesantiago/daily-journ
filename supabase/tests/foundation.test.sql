begin;

create extension if not exists pgtap with schema extensions;

select plan(13);

-- Applies to every table, including ones added later
select is_empty(
  $$ select tablename from pg_tables where schemaname = 'public' and not rowsecurity $$,
  'every table has row level security'
);
select is_empty(
  $$ select table_name from information_schema.role_table_grants
     where table_schema = 'public' and grantee = 'anon' $$,
  'signed-out visitors have no access to any table'
);
select is_empty(
  $$ select tablename from pg_tables where schemaname = 'public'
     except
     select tablename from pg_publication_tables
     where pubname = 'supabase_realtime' and schemaname = 'public' $$,
  'every table syncs in real time'
);

insert into auth.users (id, email)
values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.com');

-- User B's row
insert into public.settings (user_id) values ('00000000-0000-0000-0000-00000000000b');

-- Signed out
set local role anon;

select throws_ok(
  $$ select * from public.settings $$,
  '42501',
  null,
  'signed-out visitors cannot read settings'
);
select throws_ok(
  $$ insert into public.settings (user_id) values ('00000000-0000-0000-0000-00000000000a') $$,
  '42501',
  null,
  'signed-out visitors cannot add settings'
);

-- Signed in as user A
set local role authenticated;
set local "request.jwt.claims" to '{"sub": "00000000-0000-0000-0000-00000000000a"}';

select is_empty($$ select * from public.settings $$, 'users cannot read other rows');
select lives_ok(
  $$ insert into public.settings (created_at, updated_at) values ('2000-01-01', '2000-01-01') $$,
  'users can add their own row'
);
select results_eq(
  $$ select user_id, updated_at = now() from public.settings $$,
  $$ values ('00000000-0000-0000-0000-00000000000a'::uuid, true) $$,
  'the owner and update time are filled in'
);
select throws_ok(
  $$ insert into public.settings (user_id) values ('00000000-0000-0000-0000-00000000000b') $$,
  '42501',
  null,
  'users cannot add rows for someone else'
);
select lives_ok(
  $$ update public.settings set created_at = '1990-01-01' $$,
  'users can update their own row'
);
select results_eq(
  $$ select created_at from public.settings $$,
  $$ values ('2000-01-01'::timestamptz) $$,
  'the creation time cannot be changed'
);
select is_empty(
  $$ update public.settings set updated_at = now()
     where user_id = '00000000-0000-0000-0000-00000000000b' returning id $$,
  'users cannot update other rows'
);
select is_empty(
  $$ delete from public.settings
     where user_id = '00000000-0000-0000-0000-00000000000b' returning id $$,
  'users cannot delete other rows'
);

select * from finish();

rollback;
