begin;

create extension if not exists pgtap with schema extensions;

select plan(9);

insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-0000-0000-00000000000a', 'a@example.com',
        '{"username": "first.user", "name": "First"}');

set local role authenticated;
set local "request.jwt.claims" to '{"sub": "00000000-0000-0000-0000-00000000000a"}';

select lives_ok(
  $$ insert into public.blocks (title, type_id, recurrence_kind)
     select 'Stretch', id, 'general' from public.types where name = 'Habits' $$,
  'a habit needs no set schedule'
);
select throws_ok(
  $$ select public.convert_habits_to_records() $$,
  '42501',
  null,
  'only the database converts old habits'
);

-- Habits as they were saved before
insert into public.blocks (
  id, title, type_id, start_date, end_date, start_time, end_time, time_zone, status
)
select '10000000-0000-0000-0000-000000000001', 'Walk', id, '2026-12-01', '2026-12-01',
       '07:00', '07:45', 'UTC', 'completed'
from public.types where name = 'Habits';
insert into public.blocks (id, title, type_id, recurrence_kind, times_per_period, period,
                           habit_direction)
select '10000000-0000-0000-0000-000000000002', 'Gym', id, 'per_period', 3, 'week', 'positive'
from public.types where name = 'Habits';
insert into public.blocks (id, title, type_id, recurrence_kind, times_per_period, period,
                           habit_direction)
select '10000000-0000-0000-0000-000000000003', 'Water', id, 'per_period', 8, 'day', 'positive'
from public.types where name = 'Habits';
insert into public.blocks (id, title, type_id, start_date, status)
select '10000000-0000-0000-0000-000000000004', 'Report', id, '2026-12-01', 'completed'
from public.types where name = 'Tasks';
insert into public.block_progress (block_id, logged_on, amount)
values ('10000000-0000-0000-0000-000000000002', '2026-12-02', 2),
       ('10000000-0000-0000-0000-000000000003', '2026-12-02', 5);

reset role;
select public.convert_habits_to_records();

select results_eq(
  $$ select recurrence_kind, status, habit_direction from public.blocks
     where id = '10000000-0000-0000-0000-000000000001' $$,
  $$ values ('general', null::text, 'positive') $$,
  'a one-time habit becomes one to use again'
);
select results_eq(
  $$ select occurs_on, added, status, start_time, duration_minutes from public.occurrences
     where block_id = '10000000-0000-0000-0000-000000000001' $$,
  $$ values ('2026-12-01'::date, true, 'completed', '07:00'::time, 45) $$,
  'and its day becomes a record'
);
select results_eq(
  $$ select count(*), count(distinct occurs_at) from public.occurrences
     where block_id = '10000000-0000-0000-0000-000000000002' and status = 'completed' $$,
  $$ values (2::bigint, 2::bigint) $$,
  'times counted for a week become records'
);
select is_empty(
  $$ select 1 from public.block_progress
     where block_id = '10000000-0000-0000-0000-000000000002' $$,
  'in place of the count'
);
select results_eq(
  $$ select amount from public.block_progress
     where block_id = '10000000-0000-0000-0000-000000000003' $$,
  $$ values (5::numeric) $$,
  'a daily count stays a count'
);
select results_eq(
  $$ select recurrence_kind, status from public.blocks
     where id = '10000000-0000-0000-0000-000000000004' $$,
  $$ values ('none', 'completed') $$,
  'other blocks are left alone'
);
select public.convert_habits_to_records();
select is(
  (select count(*) from public.occurrences), 3::bigint, 'converting again adds nothing'
);

select * from finish();

rollback;
