begin;

create extension if not exists pgtap with schema extensions;

select plan(14);

insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-0000-0000-00000000000a', 'a@example.com',
        '{"username": "first.user", "name": "First"}');

set local role authenticated;
set local "request.jwt.claims" to '{"sub": "00000000-0000-0000-0000-00000000000a"}';

select lives_ok(
  $$ insert into public.blocks (title, type_id)
     select 'Buy milk', id from public.types where name = 'Tasks' $$,
  'a block needs only a title and a type'
);
select is(
  (select status from public.blocks), null, 'a new block has no status'
);
select lives_ok(
  $$ insert into public.blocks (title, type_id, start_date, end_date, start_time, end_time, time_zone)
     select 'Dentist', id, '2026-12-05', '2026-12-05', '09:00', '09:30', 'Asia/Manila'
     from public.types where name = 'Appointments' $$,
  'a block can have a date and times'
);
select lives_ok(
  $$ insert into public.blocks (title, type_id, start_date, end_date, start_time, end_time, time_zone)
     select 'Night shift', id, '2026-12-05', '2026-12-06', '22:00', '06:00', 'Asia/Manila'
     from public.types where name = 'Events' $$,
  'a block can end on a later day at an earlier time'
);
select throws_ok(
  $$ insert into public.blocks (title, type_id, start_date, start_time, end_time, time_zone)
     select 'Backwards', id, '2026-12-05', '10:00', '09:00', 'Asia/Manila' from public.types limit 1 $$,
  '23514',
  null,
  'a block cannot end before it starts on the same day'
);
select throws_ok(
  $$ insert into public.blocks (title, type_id, start_date, end_date)
     select 'Backwards', id, '2026-12-05', '2026-12-04' from public.types limit 1 $$,
  '23514',
  null,
  'a block cannot end on an earlier day'
);
select throws_ok(
  $$ insert into public.blocks (title, type_id, start_time)
     select 'No zone', id, '09:00' from public.types limit 1 $$,
  '23514',
  null,
  'a time needs a time zone'
);
select throws_ok(
  $$ insert into public.blocks (title, type_id, status)
     select 'Odd', id, 'finished' from public.types limit 1 $$,
  '23514',
  null,
  'the status must be a known one'
);
select throws_ok(
  $$ insert into public.blocks (title, type_id) select '  ', id from public.types limit 1 $$,
  '23514',
  null,
  'a title cannot be blank'
);

select lives_ok(
  $$ insert into public.block_tags (block_id, tag_id)
     select b.id, t.id from public.blocks b, public.tags t
     where b.title = 'Buy milk' and t.name = 'planning' $$,
  'a block can have tags'
);
select throws_ok(
  $$ insert into public.block_tags (block_id, tag_id)
     select b.id, t.id from public.blocks b, public.tags t
     where b.title = 'Buy milk' and t.name = 'planning' $$,
  '23505',
  null,
  'a tag is added to a block only once'
);
select lives_ok(
  $$ delete from public.tags where name = 'planning' $$,
  'a tag in use can be deleted'
);
select is(
  (select count(*) from public.block_tags), 0::bigint, 'and it is removed from its blocks'
);
insert into public.types (name) values ('Reminders');
insert into public.blocks (title, type_id)
select 'Call mum', id from public.types where name = 'Reminders';
select throws_ok(
  $$ delete from public.types where name = 'Reminders' $$,
  '23503',
  null,
  'a type in use cannot be deleted'
);

select * from finish();

rollback;
