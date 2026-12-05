begin;

create extension if not exists pgtap with schema extensions;

select plan(7);

insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-0000-0000-00000000000a', 'a@example.com',
        '{"username": "first.user", "name": "First"}');

set local role authenticated;
set local "request.jwt.claims" to '{"sub": "00000000-0000-0000-0000-00000000000a"}';

insert into public.blocks (id, title, type_id, habit_direction, recurrence_kind)
select '10000000-0000-0000-0000-000000000001', 'Read', id, 'positive', 'general'
from public.types where name = 'Habits';
insert into public.occurrences (block_id, occurs_on, occurs_at, added, status)
values ('10000000-0000-0000-0000-000000000001', '2026-12-01', '00:00:01', true, 'completed'),
       ('10000000-0000-0000-0000-000000000001', '2026-12-12', '00:00:01', true, null);

create temporary table second as
select public.split_series('10000000-0000-0000-0000-000000000001', '2026-12-10') as id;

select results_eq(
  $$ select start_date, repeat_until, habit_id, replaced_by = (select id from second)
     from public.blocks where id = '10000000-0000-0000-0000-000000000001' $$,
  $$ values (null::date, '2026-12-09'::date, '10000000-0000-0000-0000-000000000001'::uuid, true) $$,
  'a habit with no start can be split, and its earlier part points to the later one'
);
select results_eq(
  $$ select start_date, repeat_until, habit_id, replaced_by from public.blocks
     where id = (select id from second) $$,
  $$ values ('2026-12-10'::date, null::date, '10000000-0000-0000-0000-000000000001'::uuid,
             null::uuid) $$,
  'both are the same habit'
);
select results_eq(
  $$ select block_id = (select id from second) from public.occurrences order by occurs_on $$,
  $$ values (false), (true) $$,
  'records stay with the part their day is in'
);

-- Splitting the earlier part again keeps the chain in order
create temporary table middle as
select public.split_series('10000000-0000-0000-0000-000000000001', '2026-12-05') as id;
select results_eq(
  $$ select repeat_until, replaced_by = (select id from second), habit_id from public.blocks
     where id = (select id from middle) $$,
  $$ values ('2026-12-09'::date, true, '10000000-0000-0000-0000-000000000001'::uuid) $$,
  'a part split in the middle carries on to the one that followed'
);

delete from public.blocks where id = (select id from second);
select results_eq(
  $$ select replaced_by from public.blocks where id = (select id from middle) $$,
  $$ values (null::uuid) $$,
  'removing the later part leaves the one before as the last'
);

-- Other blocks are split as before, into blocks of their own
insert into public.blocks (id, title, type_id, start_date, recurrence_kind, recurrence_rule)
select '10000000-0000-0000-0000-000000000002', 'Standup', id, '2026-12-01', 'schedule',
       'FREQ=DAILY'
from public.types where name = 'Tasks';
create temporary table task as
select public.split_series('10000000-0000-0000-0000-000000000002', '2026-12-08') as id;
select results_eq(
  $$ select habit_id, replaced_by from public.blocks
     where id in ('10000000-0000-0000-0000-000000000002', (select id from task)) $$,
  $$ values (null::uuid, null::uuid), (null::uuid, null::uuid) $$,
  'only habits keep their parts together'
);

-- A schedule template follows the part that carries on
insert into public.schedule_templates (id, name)
values ('20000000-0000-0000-0000-000000000001', 'Morning');
insert into public.schedule_template_items (template_id, block_id)
values ('20000000-0000-0000-0000-000000000001', (select id from middle));
create temporary table fourth as
select public.split_series((select id from middle), '2026-12-07') as id;
select results_eq(
  $$ select block_id = (select id from fourth) from public.schedule_template_items $$,
  $$ values (true) $$,
  'templates add to the newest part'
);

select * from finish();

rollback;
