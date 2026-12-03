begin;

create extension if not exists pgtap with schema extensions;

select plan(5);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.com');

set local role authenticated;
set local "request.jwt.claims" to '{"sub": "00000000-0000-0000-0000-00000000000a"}';

select lives_ok(
  $$ insert into public.hidden_title_suggestions (title_key) values ('water plants') $$,
  'a title can be hidden from the suggestions'
);
select throws_ok(
  $$ insert into public.hidden_title_suggestions (title_key) values ('water plants') $$,
  '23505',
  null,
  'a title is hidden only once'
);
select throws_ok(
  $$ insert into public.hidden_title_suggestions (title_key) values ('Water Plants') $$,
  '23514',
  null,
  'titles are saved in lower case'
);
select throws_ok(
  $$ insert into public.hidden_title_suggestions (title_key) values ('') $$,
  '23514',
  null,
  'a title cannot be empty'
);
select lives_ok(
  $$ delete from public.hidden_title_suggestions $$,
  'a hidden title can be shown again'
);

select * from finish();

rollback;
