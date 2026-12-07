begin;

create extension if not exists pgtap with schema extensions;

select plan(7);

insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-0000-0000-00000000000a', 'a@example.com',
        '{"username": "first.user", "name": "First"}');

set local role authenticated;
set local "request.jwt.claims" to '{"sub": "00000000-0000-0000-0000-00000000000a"}';

insert into public.blocks (id, title, type_id, parent_id)
select ids.id, ids.title, t.id, ids.parent
from (values
  ('10000000-0000-0000-0000-000000000001'::uuid, 'Parent', null::uuid),
  ('10000000-0000-0000-0000-000000000002'::uuid, 'Child',
   '10000000-0000-0000-0000-000000000001'::uuid),
  ('10000000-0000-0000-0000-000000000003'::uuid, 'Other', null::uuid)
) ids (id, title, parent), public.types t where t.name = 'Tasks';

select is(
  (select archived_at from public.blocks where id = '10000000-0000-0000-0000-000000000001'),
  null,
  'blocks start out not archived'
);

select lives_ok(
  $$ select public.archive_block_tree('10000000-0000-0000-0000-000000000001') $$,
  'a block can be archived'
);
select is(
  (select count(*) from public.blocks where archived_at is not null)::int,
  2,
  'its sub-blocks are archived with it'
);
select is(
  (select archived_at from public.blocks where id = '10000000-0000-0000-0000-000000000003'),
  null,
  'other blocks are left alone'
);

select lives_ok(
  $$ select public.archive_block_tree('10000000-0000-0000-0000-000000000002', false) $$,
  'a block can be restored'
);
select is(
  (select count(*) from public.blocks where archived_at is not null)::int,
  0,
  'a restored block brings back its parent too'
);

-- Habits: every part is archived together
insert into public.blocks (id, title, type_id, habit_id)
select ids.id, 'Habit', t.id, ids.habit
from (values
  ('20000000-0000-0000-0000-000000000001'::uuid, null::uuid),
  ('20000000-0000-0000-0000-000000000002'::uuid, '20000000-0000-0000-0000-000000000001'::uuid)
) ids (id, habit), public.types t where t.name = 'Habits';

select public.archive_block_tree('20000000-0000-0000-0000-000000000002');
select is(
  (select count(*) from public.blocks where title = 'Habit' and archived_at is not null)::int,
  2,
  'archiving one part of a habit archives every part'
);

select * from finish();
rollback;
