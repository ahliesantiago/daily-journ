begin;

create extension if not exists pgtap with schema extensions;

select plan(10);

insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-0000-0000-00000000000a', 'a@example.com',
        '{"username": "first.user", "name": "First"}');

set local role authenticated;
set local "request.jwt.claims" to '{"sub": "00000000-0000-0000-0000-00000000000a"}';

select results_eq(
  $$ select name from public.focus_groups order by created_at $$,
  $$ values ('Creative'), ('Rest'), ('Work and study'), ('Workout'), ('Social') $$,
  'a new account starts with five focus groups'
);

insert into public.schedule_templates (id, name, group_id)
select '20000000-0000-0000-0000-000000000001', 'Morning', id
from public.focus_groups where name = 'Rest';

select lives_ok(
  $$ insert into public.schedule_template_items (template_id, title, type_id, start_time, duration_minutes)
     select '20000000-0000-0000-0000-000000000001', 'Read', id, '07:00', 30
     from public.types where name = 'Tasks' $$,
  'a template can have a new entry'
);
insert into public.blocks (id, title, type_id, recurrence_kind, times_per_period, period)
select '10000000-0000-0000-0000-000000000001', 'Water', id, 'per_period', 8, 'day'
from public.types where name = 'Habits';
select lives_ok(
  $$ insert into public.schedule_template_items (template_id, block_id)
     values ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001') $$,
  'or an existing block'
);
select throws_ok(
  $$ insert into public.schedule_template_items (template_id)
     values ('20000000-0000-0000-0000-000000000001') $$,
  '23514',
  null,
  'but not nothing'
);
select throws_ok(
  $$ insert into public.schedule_template_items (template_id, block_id, title)
     values ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'x') $$,
  '23514',
  null,
  'nor both'
);

delete from public.focus_groups where name = 'Rest';
select is(
  (select group_id from public.schedule_templates), null, 'a template outlives its group'
);
delete from public.blocks where id = '10000000-0000-0000-0000-000000000001';
select is(
  (select count(*) from public.schedule_template_items), 1::bigint,
  'deleting a block takes it out of templates'
);
insert into public.types (id, name) values ('30000000-0000-0000-0000-000000000001', 'Reminders');
insert into public.schedule_template_items (template_id, title, type_id)
values ('20000000-0000-0000-0000-000000000001', 'Call', '30000000-0000-0000-0000-000000000001');
select throws_ok(
  $$ delete from public.types where name = 'Reminders' $$,
  '23503',
  null,
  'a type a template uses cannot be deleted'
);
delete from public.schedule_templates;
select is_empty(
  $$ select * from public.schedule_template_items $$, 'deleting a template deletes its entries'
);

set local role anon;
select throws_ok(
  $$ select * from public.schedule_templates $$, '42501', null,
  'signed-out visitors cannot read templates'
);

select * from finish();

rollback;
