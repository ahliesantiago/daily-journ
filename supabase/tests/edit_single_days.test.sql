begin;

create extension if not exists pgtap with schema extensions;

select plan(17);

insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-0000-0000-00000000000a', 'a@example.com',
        '{"username": "first.user", "name": "First"}');

set local role authenticated;
set local "request.jwt.claims" to '{"sub": "00000000-0000-0000-0000-00000000000a"}';

insert into public.blocks (
  id, title, type_id, start_date, end_date, start_time, end_time, time_zone,
  recurrence_kind, recurrence_rule
)
select '10000000-0000-0000-0000-000000000001', 'Run', id, '2026-12-01', '2026-12-01',
       '07:00', '08:00', 'UTC', 'schedule', 'FREQ=DAILY'
from public.types where name = 'Tasks';

insert into public.block_tags (block_id, tag_id)
select '10000000-0000-0000-0000-000000000001', id from public.tags where name = 'cardio';

-- A sub-block of one day, and one of every day
insert into public.blocks (id, title, type_id, start_date, parent_id, parent_day)
select '10000000-0000-0000-0000-000000000002', 'Stretch', id, '2026-12-07',
       '10000000-0000-0000-0000-000000000001', '2026-12-07'
from public.types where name = 'Tasks';
insert into public.blocks (
  id, title, type_id, start_date, recurrence_kind, recurrence_rule, parent_id, follows_parent
)
select '10000000-0000-0000-0000-000000000003', 'Drink water', id, '2026-12-01', 'schedule',
       'FREQ=DAILY', '10000000-0000-0000-0000-000000000001', true
from public.types where name = 'Tasks';

select throws_ok(
  $$ insert into public.occurrences (block_id, occurs_on, overrides)
     values ('10000000-0000-0000-0000-000000000001', '2026-12-04', '[1]') $$,
  '23514',
  null,
  'what a day has of its own is a set of named details'
);

insert into public.occurrences (block_id, occurs_on, status, overrides)
values ('10000000-0000-0000-0000-000000000001', '2026-12-07', 'completed',
        '{"title": "Long run", "tag_ids": []}');
insert into public.block_progress (block_id, logged_on, amount)
values ('10000000-0000-0000-0000-000000000001', '2026-12-07', 5);

create temporary table made as
select public.detach_day(
  '10000000-0000-0000-0000-000000000001', '2026-12-07', '00:00',
  '2026-12-07', '2026-12-07', '09:00', '10:30', 'UTC'
) as id;

select results_eq(
  $$ select title, recurrence_kind, status, start_time from public.blocks
     where id = (select id from made) $$,
  $$ values ('Long run', 'none', 'completed', '09:00'::time) $$,
  'a detached day is a block of its own, with that day''s details and status'
);
select is_empty(
  $$ select 1 from public.block_tags where block_id = (select id from made) $$,
  'and that day''s tags'
);
select results_eq(
  $$ select amount from public.block_progress where block_id = (select id from made) $$,
  $$ values (5::numeric) $$,
  'its amount goes with it'
);
select results_eq(
  $$ select parent_id = (select id from made), parent_day from public.blocks
     where id = '10000000-0000-0000-0000-000000000002' $$,
  $$ values (true, null::date) $$,
  'so does the sub-block of that day'
);
select results_eq(
  $$ select parent_id from public.blocks where id = '10000000-0000-0000-0000-000000000003' $$,
  $$ values ('10000000-0000-0000-0000-000000000001'::uuid) $$,
  'the sub-block of every day stays with the series'
);
select results_eq(
  $$ select block_id, removed, status, overrides from public.occurrences
     where occurs_on = '2026-12-07' order by block_id $$,
  $$ values ('10000000-0000-0000-0000-000000000001'::uuid, true, null::text, null::jsonb),
            ('10000000-0000-0000-0000-000000000003'::uuid, true, null, null) $$,
  'and both are gone from that day'
);

-- Removing a day added by hand leaves nothing behind
insert into public.occurrences (block_id, occurs_on, occurs_at, added)
values ('10000000-0000-0000-0000-000000000001', '2026-12-09', '00:00:01', true);
select lives_ok(
  $$ select public.remove_day('10000000-0000-0000-0000-000000000001', '2026-12-09', '00:00:01') $$,
  'an added day can be removed'
);
select is_empty(
  $$ select 1 from public.occurrences where occurs_on = '2026-12-09' $$,
  'and is forgotten'
);

-- Splitting a repeat that has no schedule
insert into public.blocks (
  id, title, type_id, start_date, recurrence_kind, times_per_period, period
)
select '10000000-0000-0000-0000-000000000004', 'Read', id, '2026-12-01', 'per_period', 3, 'week'
from public.types where name = 'Tasks';
create temporary table later as
select public.split_series('10000000-0000-0000-0000-000000000004', '2026-12-10') as id;

select results_eq(
  $$ select recurrence_kind, times_per_period, period, start_date from public.blocks
     where id = (select id from later) $$,
  $$ values ('per_period', 3, 'week', '2026-12-10'::date) $$,
  'the later part repeats the same way'
);
select results_eq(
  $$ select repeat_until from public.blocks where id = '10000000-0000-0000-0000-000000000004' $$,
  $$ values ('2026-12-09'::date) $$,
  'and the earlier part ends the day before'
);

create temporary table follower as
select public.split_series('10000000-0000-0000-0000-000000000003', '2026-12-10') as id;
select results_eq(
  $$ select follows_parent from public.blocks where id = (select id from follower) $$,
  $$ values (true) $$,
  'a split sub-block still follows its parent'
);

select throws_ok(
  $$ select public.detach_day((select id from made), '2026-12-07', '00:00',
       '2026-12-07', null, null, null, null) $$,
  'P0001',
  'This block does not repeat',
  'only repeating blocks have days to detach'
);

-- Another account can't reach any of it
set local "request.jwt.claims" to '{"sub": "00000000-0000-0000-0000-00000000000b"}';
select throws_ok(
  $$ select public.detach_day('10000000-0000-0000-0000-000000000001', '2026-12-08', '00:00',
       '2026-12-08', null, null, null, null) $$,
  'P0001',
  'This block does not repeat',
  'another account cannot detach a day'
);
select throws_ok(
  $$ select public.remove_day('10000000-0000-0000-0000-000000000001', '2026-12-08', '00:00') $$,
  null,
  null,
  'or remove one'
);

set local role anon;
select throws_ok(
  $$ select public.remove_day('10000000-0000-0000-0000-000000000001', '2026-12-08', '00:00') $$,
  '42501',
  null,
  'signed-out visitors cannot remove days'
);
select throws_ok(
  $$ select public.detach_day('10000000-0000-0000-0000-000000000001', '2026-12-08', '00:00',
       '2026-12-08', null, null, null, null) $$,
  '42501',
  null,
  'or detach them'
);

select * from finish();

rollback;
