begin;

create extension if not exists pgtap with schema extensions;

select plan(10);

set local role anon;
select is(public.is_setup_complete(), false, 'setup is open before there is a user');
reset role;

select throws_ok(
  $$ insert into auth.users (id, email, raw_user_meta_data)
     values (gen_random_uuid(), 'bad@example.com', '{"username": "Not Valid", "name": "A"}') $$,
  '23514',
  null,
  'invalid usernames are rejected'
);

select lives_ok(
  $$ insert into auth.users (id, email, raw_user_meta_data)
     values ('00000000-0000-0000-0000-00000000000a', 'a@example.com',
             '{"username": "first.user", "name": "First"}') $$,
  'the first user can be created'
);
select results_eq(
  $$ select username, name from public.profiles $$,
  $$ values ('first.user', 'First') $$,
  'a profile is created from the setup details'
);
select throws_ok(
  $$ insert into auth.users (id, email) values (gen_random_uuid(), 'b@example.com') $$,
  'P0001',
  'This app already has a user',
  'a second user cannot be created'
);

set local role anon;
select is(public.is_setup_complete(), true, 'setup closes once there is a user');
select throws_ok(
  $$ select * from public.profiles $$,
  '42501',
  null,
  'signed-out visitors cannot read profiles'
);

set local role authenticated;
set local "request.jwt.claims" to '{"sub": "00000000-0000-0000-0000-00000000000b"}';
select is_empty($$ select * from public.profiles $$, 'other accounts cannot read the profile');

set local "request.jwt.claims" to '{"sub": "00000000-0000-0000-0000-00000000000a"}';
select lives_ok(
  $$ update public.profiles set name = 'Alias' $$,
  'the user can change their name'
);
select results_eq(
  $$ select name from public.profiles $$,
  $$ values ('Alias') $$,
  'the new name is saved'
);

select * from finish();

rollback;
