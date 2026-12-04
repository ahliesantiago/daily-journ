begin;

create extension if not exists pgtap with schema extensions;

select plan(5);

insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-0000-0000-00000000000a', 'a@example.com',
        '{"username": "first.user", "name": "First"}');

set local role authenticated;
set local "request.jwt.claims" to '{"sub": "00000000-0000-0000-0000-00000000000a"}';

insert into public.blocks (id, title, type_id, start_date, start_time, time_zone,
                           recurrence_kind, recurrence_rule)
select '10000000-0000-0000-0000-000000000001', 'Gym', id, '2026-12-07', '09:00', 'UTC',
       'schedule', 'FREQ=WEEKLY;BYDAY=MO'
from public.types limit 1;

select lives_ok(
  $$ insert into public.occurrences (block_id, occurs_on, occurs_at, added, start_time) values
       ('10000000-0000-0000-0000-000000000001', '2026-12-07', '00:00', false, null),
       ('10000000-0000-0000-0000-000000000001', '2026-12-07', '00:00:01', true, '18:00'),
       ('10000000-0000-0000-0000-000000000001', '2026-12-14', '00:00:01', true, '19:00') $$,
  'instances can be added to a day beside the one the rule gives'
);

select public.change_series('10000000-0000-0000-0000-000000000001', null,
  true, '10:00', null, null, true, 1);
select results_eq(
  $$ select start_time from public.occurrences where added order by occurs_on $$,
  $$ values ('18:00'::time), ('19:00'::time) $$,
  'changing the series keeps the times of added instances'
);

select public.shift_series('10000000-0000-0000-0000-000000000001', 'FREQ=WEEKLY;BYDAY=TU',
  0, 1, null, 1);
select results_eq(
  $$ select occurs_on from public.occurrences where added order by occurs_on $$,
  $$ values ('2026-12-07'::date), ('2026-12-14'::date) $$,
  'and moving it to another weekday leaves them on their days'
);
select is(
  (select occurs_on from public.occurrences where not added), '2026-12-08'::date,
  'while the saved days of the series move'
);

select lives_ok(
  $$ delete from public.occurrences where added $$,
  'added instances can be removed'
);

select * from finish();

rollback;
