begin;

create extension if not exists pgtap with schema extensions;

select plan(16);

insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-0000-0000-00000000000a', 'a@example.com',
        '{"username": "first.user", "name": "First"}');

set local role authenticated;
set local "request.jwt.claims" to '{"sub": "00000000-0000-0000-0000-00000000000a"}';

select results_eq(
  $$ select name from public.frequencies order by created_at $$,
  $$ values ('Occasionally'), ('Regularly'), ('Frequently') $$,
  'a new account starts with three frequencies'
);
select throws_ok(
  $$ insert into public.frequencies (name) values ('regularly') $$,
  '23505',
  null,
  'frequency names are unique, ignoring capitals'
);

select lives_ok(
  $$ insert into public.blocks (title, type_id) select 'One-off', id from public.types limit 1 $$,
  'a block is one-time by default'
);
select is(
  (select recurrence_kind || '/' || completion_kind from public.blocks), 'none/simple',
  'and counts as done when marked completed'
);

-- Recurrence
select lives_ok(
  $$ insert into public.blocks (title, type_id, start_date, recurrence_kind, recurrence_rule, repeat_until)
     select 'Gym', id, '2026-12-07', 'schedule', 'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE', '2027-03-01'
     from public.types limit 1 $$,
  'a block can repeat on a schedule until a date'
);
select lives_ok(
  $$ insert into public.blocks (title, type_id, recurrence_kind, times_per_period, period)
     select 'Drink water', id, 'per_period', 8, 'day' from public.types limit 1 $$,
  'a block can repeat a number of times per period'
);
select lives_ok(
  $$ insert into public.blocks (title, type_id, recurrence_kind, frequency_id)
     select 'Call a friend', t.id, 'general', f.id
     from public.types t, public.frequencies f where f.name = 'Occasionally' limit 1 $$,
  'a block can repeat with a general frequency'
);
select throws_ok(
  $$ insert into public.blocks (title, type_id, recurrence_kind)
     select 'No rule', id, 'schedule' from public.types limit 1 $$,
  '23514',
  null,
  'a scheduled block needs a rule'
);
select throws_ok(
  $$ insert into public.blocks (title, type_id, recurrence_rule)
     select 'Stray rule', id, 'FREQ=DAILY' from public.types limit 1 $$,
  '23514',
  null,
  'a one-time block has no rule'
);
select throws_ok(
  $$ insert into public.blocks (title, type_id, recurrence_kind, recurrence_rule)
     select 'Odd rule', id, 'schedule', 'EVERY DAY' from public.types limit 1 $$,
  '23514',
  null,
  'the rule must be a valid RRULE'
);
select throws_ok(
  $$ insert into public.blocks (title, type_id, start_date, recurrence_kind, recurrence_rule, repeat_until)
     select 'Backwards', id, '2026-12-07', 'schedule', 'FREQ=DAILY', '2026-12-01'
     from public.types limit 1 $$,
  '23514',
  null,
  'a block cannot stop repeating before it starts'
);

-- Completion goals
select lives_ok(
  $$ insert into public.blocks (title, type_id, completion_kind, goal_amount, goal_unit)
     select 'Run', id, 'goal', 2.5, 'km' from public.types limit 1 $$,
  'a block can have a goal'
);
select throws_ok(
  $$ insert into public.blocks (title, type_id, completion_kind)
     select 'No goal', id, 'goal' from public.types limit 1 $$,
  '23514',
  null,
  'a goal needs an amount and a unit'
);
select throws_ok(
  $$ insert into public.blocks (title, type_id, completion_kind, goal_amount, goal_unit)
     select 'Zero', id, 'goal', 0, 'km' from public.types limit 1 $$,
  '23514',
  null,
  'a goal must be more than zero'
);

-- Frequencies in use
select throws_ok(
  $$ delete from public.frequencies where name = 'Occasionally' $$,
  '23503',
  null,
  'a frequency in use cannot be deleted'
);
select lives_ok(
  $$ delete from public.frequencies where name = 'Regularly' $$,
  'an unused frequency can be deleted'
);

select * from finish();

rollback;
