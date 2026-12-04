begin;

create extension if not exists pgtap with schema extensions;

select plan(18);

insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-0000-0000-00000000000a', 'a@example.com',
        '{"username": "first.user", "name": "First"}');

set local role authenticated;
set local "request.jwt.claims" to '{"sub": "00000000-0000-0000-0000-00000000000a"}';

insert into public.blocks (id, title, type_id, start_date, end_date, start_time, end_time, time_zone,
                           recurrence_kind, recurrence_rule, repeat_until)
select '10000000-0000-0000-0000-000000000001', 'Gym', id, '2026-12-07', '2026-12-07', '18:00', '19:00',
       'UTC', 'schedule', 'FREQ=DAILY', '2026-12-31'
from public.types where name = 'Tasks';
insert into public.block_tags (block_id, tag_id)
select '10000000-0000-0000-0000-000000000001', id from public.tags where name = 'cardio';

select lives_ok(
  $$ insert into public.occurrences (block_id, occurs_on, status)
     values ('10000000-0000-0000-0000-000000000001', '2026-12-08', 'completed') $$,
  'one day of a repeating block can have a status'
);
select throws_ok(
  $$ insert into public.occurrences (block_id, occurs_on)
     values ('10000000-0000-0000-0000-000000000001', '2026-12-08') $$,
  '23505',
  null,
  'a day is saved only once'
);
select throws_ok(
  $$ insert into public.occurrences (block_id, occurs_on, duration_minutes)
     values ('10000000-0000-0000-0000-000000000001', '2026-12-09', 30) $$,
  '23514',
  null,
  'a changed duration needs a start time'
);
insert into public.occurrences (block_id, occurs_on, start_time, duration_minutes, pane_position)
values ('10000000-0000-0000-0000-000000000001', '2026-12-15', '07:00', 30, 1);

-- This and future
select lives_ok(
  $$ select public.change_series('10000000-0000-0000-0000-000000000001', '2026-12-10',
       true, '20:00', '21:30', 0, false, null) $$,
  'a series can change from a day on'
);
select results_eq(
  $$ select start_date, start_time, repeat_until from public.blocks
     where id = '10000000-0000-0000-0000-000000000001' $$,
  $$ values ('2026-12-07'::date, '18:00'::time, '2026-12-09'::date) $$,
  'the earlier part keeps its time and stops the day before'
);
select results_eq(
  $$ select start_date, end_date, start_time, end_time, repeat_until from public.blocks
     where id <> '10000000-0000-0000-0000-000000000001' $$,
  $$ values ('2026-12-10'::date, '2026-12-10'::date, '20:00'::time, '21:30'::time, '2026-12-31'::date) $$,
  'the later part starts that day with the new time'
);
select is(
  (select count(*) from public.block_tags), 2::bigint, 'both parts keep the tags'
);
select results_eq(
  $$ select occurs_on, start_time is null from public.occurrences
     where block_id <> '10000000-0000-0000-0000-000000000001' $$,
  $$ values ('2026-12-15'::date, true) $$,
  'later days move to the new part and follow its time'
);
select results_eq(
  $$ select status from public.occurrences where block_id = '10000000-0000-0000-0000-000000000001' $$,
  $$ values ('completed') $$,
  'earlier days keep their status'
);

-- All
select lives_ok(
  $$ select public.change_series('10000000-0000-0000-0000-000000000001', null,
       false, null, null, null, true, 2) $$,
  'a whole series can change'
);
select is(
  (select pane_position from public.blocks where id = '10000000-0000-0000-0000-000000000001'),
  2,
  'the whole series takes the new position'
);
select lives_ok(
  $$ select public.change_series('10000000-0000-0000-0000-000000000001', '2026-12-07',
       true, '23:30', '00:30', 1, false, null) $$,
  'changing from the first day changes the whole series'
);
select is((select count(*) from public.blocks), 2::bigint, 'without splitting it');
select throws_ok(
  $$ select public.change_series(gen_random_uuid(), null, false, null, null, null, true, 0) $$,
  'P0001',
  'This block does not repeat',
  'only repeating blocks have a series'
);

-- Postponing
select lives_ok(
  $$ insert into public.blocks (title, type_id, start_time, end_time, time_zone)
     select 'Night shift', id, '22:00', '06:00', 'UTC' from public.types limit 1 $$,
  'a postponed block keeps times that cross midnight'
);

select lives_ok(
  $$ delete from public.blocks where id = '10000000-0000-0000-0000-000000000001' $$,
  'a repeating block can be deleted'
);
select is_empty(
  $$ select * from public.occurrences where block_id = '10000000-0000-0000-0000-000000000001' $$,
  'and its days go with it'
);

set local role anon;
select throws_ok(
  $$ select * from public.occurrences $$, '42501', null, 'signed-out visitors cannot read occurrences'
);

select * from finish();

rollback;
