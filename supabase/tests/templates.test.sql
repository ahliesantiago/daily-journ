begin;

create extension if not exists pgtap with schema extensions;

select plan(29);

insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-0000-0000-00000000000a', 'a@example.com',
        '{"username": "first.user", "name": "First"}');

set local role authenticated;
set local "request.jwt.claims" to '{"sub": "00000000-0000-0000-0000-00000000000a"}';

select results_eq(
  $$ select name from public.types order by created_at $$,
  $$ values ('Tasks'), ('Habits'), ('Events'), ('Appointments') $$,
  'a new account starts with the four types'
);
select results_eq(
  $$ select name from public.priorities order by position $$,
  $$ values ('High'), ('Medium'), ('Low'), ('None') $$,
  'a new account starts with the priorities, highest first'
);
select results_eq(
  $$ select name from public.metrics order by created_at $$,
  $$ values ('Mood'), ('Hydration'), ('Weight'), ('Sleep'), ('Stress'), ('Physical health'),
            ('Mental health'), ('Headache'), ('Period'), ('Feeling') $$,
  'a new account starts with the metrics'
);
select results_eq(
  $$ select name, icon from public.metrics where name in ('Weight', 'Sleep') order by created_at $$,
  $$ values ('Weight', 'scale'), ('Sleep', 'moon') $$,
  'Weight and Sleep start with a scale and a moon'
);
select is_empty(
  $$ select 1 from public.metrics where coalesce(icon, '') = '' $$,
  'and every metric a new account starts with has an icon'
);
select results_eq(
  $$ select (select count(*) from public.tags), (select count(*) from public.categories) $$,
  $$ values (5::bigint, 6::bigint) $$,
  'a new account starts with five tags, and five categories plus Default'
);

-- Tags and categories
select lives_ok($$ insert into public.tags (name, color) values ('Errands', 'green') $$, 'tags can be added');
select throws_ok(
  $$ insert into public.tags (name) values ('ERRANDS') $$,
  '23505',
  null,
  'tag names are unique, ignoring capitals'
);
select throws_ok(
  $$ insert into public.tags (name, color) values ('Odd', 'chartreuse') $$,
  '23514',
  null,
  'colors must come from the palette'
);
select lives_ok($$ delete from public.categories where name = 'Work' $$, 'default categories can be removed');
select is_empty($$ select * from public.categories where name = 'Work' $$, 'and they stay removed');

-- Types
select throws_ok(
  $$ update public.types set name = 'Chores' where name = 'Tasks' $$,
  'P0001',
  'The default types cannot be renamed',
  'a default type cannot be renamed'
);
select results_eq(
  $$ select name from public.types where auto_completes order by created_at $$,
  $$ values ('Events'), ('Appointments') $$,
  'events and appointments complete by themselves, and tasks and habits do not'
);
select throws_ok(
  $$ update public.types set auto_completes = true where name = 'Tasks' $$,
  'P0001',
  'The default types keep how they complete',
  'a default type keeps how it completes'
);
select lives_ok(
  $$ insert into public.types (name, auto_completes) values ('Classes', true) $$,
  'a type of the user''s own can complete by itself'
);
select results_eq(
  $$ select auto_completes from public.types where name = 'Classes' $$, $$ values (true) $$,
  'as chosen'
);
delete from public.types where name = 'Classes';
select lives_ok(
  $$ update public.types set description = 'Things to do' where name = 'Tasks' $$,
  'a default type can have a new description'
);
select lives_ok($$ delete from public.types where name = 'Events' $$, 'deleting a default type does nothing');
select is(
  (select count(*) from public.types), 4::bigint, 'default types are not removed'
);
select lives_ok(
  $$ insert into public.types (name) values ('Reminders'); delete from public.types where name = 'Reminders' $$,
  'custom types can be added and removed'
);

-- Priorities
select lives_ok($$ delete from public.priorities where name = 'Low' $$, 'a priority can be removed');
select lives_ok($$ delete from public.priorities where name = 'None' $$, 'deleting None does nothing');
select is(
  (select count(*) from public.priorities where is_none), 1::bigint, 'None is not removed'
);

-- Metrics
select lives_ok(
  $$ update public.metrics set name = 'Water', rating_max = 10 where name = 'Hydration' $$,
  'a default metric can be changed'
);
select lives_ok($$ delete from public.metrics where name = 'Mood' $$, 'deleting a default metric does nothing');
select is((select count(*) from public.metrics), 10::bigint, 'default metrics are not removed');
select throws_ok(
  $$ update public.metrics set kind = 'number', rating_max = null where name = 'Water' $$,
  'P0001',
  'A metric cannot change kind',
  'a metric cannot change kind'
);
select throws_ok(
  $$ insert into public.metrics (name, kind, rating_max, unit) values ('Odd', 'rating', 5, 'kg') $$,
  '23514',
  null,
  'a rating has no unit'
);

-- Signed out
set local role anon;
select throws_ok($$ select * from public.tags $$, '42501', null, 'signed-out visitors cannot read tags');

select * from finish();

rollback;
