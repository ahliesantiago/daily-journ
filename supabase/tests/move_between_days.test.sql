begin;

create extension if not exists pgtap with schema extensions;

select plan(8);

insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-0000-0000-00000000000a', 'a@example.com',
        '{"username": "first.user", "name": "First"}');

set local role authenticated;
set local "request.jwt.claims" to '{"sub": "00000000-0000-0000-0000-00000000000a"}';

-- Mondays and Wednesdays from 7 December 2026
insert into public.blocks (id, title, type_id, start_date, end_date, recurrence_kind,
                           recurrence_rule, repeat_until)
select '10000000-0000-0000-0000-000000000001', 'Gym', id, '2026-12-07', '2026-12-07', 'schedule',
       'FREQ=WEEKLY;BYDAY=MO,WE', '2026-12-31'
from public.types limit 1;

select lives_ok(
  $$ insert into public.occurrences (block_id, occurs_on, moved_to)
     values ('10000000-0000-0000-0000-000000000001', '2026-12-09', '2026-12-11') $$,
  'one day can be moved to another date'
);
insert into public.occurrences (block_id, occurs_on, status)
values ('10000000-0000-0000-0000-000000000001', '2026-12-14', 'completed');

-- Mondays become Tuesdays
select lives_ok(
  $$ select public.shift_series('10000000-0000-0000-0000-000000000001',
       'FREQ=WEEKLY;BYDAY=TU,WE', 0, 1, null, 1) $$,
  'a weekday of a series can move'
);
select results_eq(
  $$ select recurrence_rule, repeat_until from public.blocks $$,
  $$ values ('FREQ=WEEKLY;BYDAY=TU,WE', '2027-01-01'::date) $$,
  'with the new rule, ending a day later so the last time stays'
);
select results_eq(
  $$ select occurs_on from public.occurrences order by occurs_on $$,
  $$ values ('2026-12-09'::date), ('2026-12-15'::date) $$,
  'saved Mondays move with it, and other days stay'
);

-- From a later day on, everything moves back a day
select isnt(
  public.shift_series('10000000-0000-0000-0000-000000000001',
    'FREQ=WEEKLY;BYDAY=MO,WE', -1, -1, '2026-12-15', 2),
  '10000000-0000-0000-0000-000000000001'::uuid,
  'moving from a day on splits the series'
);
select results_eq(
  $$ select start_date, recurrence_rule from public.blocks order by start_date $$,
  $$ values ('2026-12-07'::date, 'FREQ=WEEKLY;BYDAY=TU,WE'),
            ('2026-12-14'::date, 'FREQ=WEEKLY;BYDAY=MO,WE') $$,
  'only the later part moves'
);
select is(
  (select status from public.occurrences where occurs_on = '2026-12-14'),
  'completed',
  'and keeps its statuses'
);

set local role anon;
select throws_ok(
  $$ select public.shift_series(gen_random_uuid(), 'FREQ=DAILY', 0, 0) $$,
  '42501',
  null,
  'signed-out visitors cannot move blocks'
);

select * from finish();

rollback;
