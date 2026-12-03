begin;

create extension if not exists pgtap with schema extensions;

select plan(4);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000a', 'a@example.com');

set local role authenticated;
set local "request.jwt.claims" to '{"sub": "00000000-0000-0000-0000-00000000000a"}';

select lives_ok($$ insert into public.settings default values $$, 'settings can be created');
select is(
  (select default_duration_minutes from public.settings), 30, 'blocks last 30 minutes by default'
);
select lives_ok(
  $$ update public.settings set default_duration_minutes = 45 $$,
  'the default duration can be changed'
);
select throws_ok(
  $$ update public.settings set default_duration_minutes = 0 $$,
  '23514',
  null,
  'the default duration must be at least 5 minutes'
);

select * from finish();

rollback;
