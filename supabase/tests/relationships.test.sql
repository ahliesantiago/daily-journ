begin;

create extension if not exists pgtap with schema extensions;

select plan(15);

insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-0000-0000-00000000000a', 'a@example.com',
        '{"username": "first.user", "name": "First"}');

set local role authenticated;
set local "request.jwt.claims" to '{"sub": "00000000-0000-0000-0000-00000000000a"}';

insert into public.blocks (id, title, type_id)
select ids.id, ids.title, t.id
from (values
  ('10000000-0000-0000-0000-000000000001'::uuid, 'One'),
  ('10000000-0000-0000-0000-000000000002'::uuid, 'Two'),
  ('10000000-0000-0000-0000-000000000003'::uuid, 'Three'),
  ('10000000-0000-0000-0000-000000000004'::uuid, 'Four')
) ids (id, title), public.types t where t.name = 'Tasks';

select lives_ok(
  $$ update public.blocks set parent_id = '10000000-0000-0000-0000-000000000001'
     where id = '10000000-0000-0000-0000-000000000002' $$,
  'a block can have a parent'
);
select lives_ok(
  $$ update public.blocks set parent_id = '10000000-0000-0000-0000-000000000002'
     where id = '10000000-0000-0000-0000-000000000003' $$,
  'blocks nest three levels deep'
);
select throws_ok(
  $$ update public.blocks set parent_id = '10000000-0000-0000-0000-000000000003'
     where id = '10000000-0000-0000-0000-000000000004' $$,
  'P0001',
  'Blocks nest at most 3 levels deep',
  'but not four'
);
select throws_ok(
  $$ update public.blocks set parent_id = '10000000-0000-0000-0000-000000000004'
     where id = '10000000-0000-0000-0000-000000000001' $$,
  'P0001',
  'Blocks nest at most 3 levels deep',
  'nor by putting a family under another block'
);
select throws_ok(
  $$ update public.blocks set parent_id = '10000000-0000-0000-0000-000000000003'
     where id = '10000000-0000-0000-0000-000000000001' $$,
  'P0001',
  'A block cannot be inside itself',
  'no loops'
);
select throws_ok(
  $$ update public.blocks set parent_id = id where id = '10000000-0000-0000-0000-000000000004' $$,
  'P0001',
  'A block cannot be inside itself',
  'nor its own parent'
);

select lives_ok(
  $$ insert into public.block_relations (block_a, block_b)
     values ('10000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000004') $$,
  'blocks can be related'
);
select throws_ok(
  $$ insert into public.block_relations (block_a, block_b)
     values ('10000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000001') $$,
  '23514',
  null,
  'a pair is saved in one order only'
);

-- Deleting
delete from public.blocks where id = '10000000-0000-0000-0000-000000000001';
select is(
  (select parent_id from public.blocks where id = '10000000-0000-0000-0000-000000000002'),
  null,
  'sub-blocks stay when their parent is deleted'
);
select is_empty($$ select * from public.block_relations $$, 'and its links go');

select lives_ok(
  $$ select public.delete_block_tree('10000000-0000-0000-0000-000000000002') $$,
  'a block can be deleted with its sub-blocks'
);
select results_eq(
  $$ select title from public.blocks $$,
  $$ values ('Four') $$,
  'leaving the others'
);

-- Splitting a series
insert into public.blocks (id, title, type_id, parent_id, start_date, recurrence_kind, recurrence_rule)
select '10000000-0000-0000-0000-000000000005', 'Daily', type_id,
       '10000000-0000-0000-0000-000000000004', '2026-12-01', 'schedule', 'FREQ=DAILY'
from public.blocks limit 1;
insert into public.block_relations (block_a, block_b)
values ('10000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000005');
select public.change_series('10000000-0000-0000-0000-000000000005', '2026-12-05',
  false, null, null, null, true, 1);
select is(
  (select count(*) from public.blocks where parent_id = '10000000-0000-0000-0000-000000000004'),
  2::bigint,
  'both parts of a split series keep the parent'
);
select is(
  (select count(*) from public.block_relations), 2::bigint, 'and the related blocks'
);

set local role anon;
select throws_ok(
  $$ select * from public.block_relations $$, '42501', null, 'signed-out visitors cannot read links'
);

select * from finish();

rollback;
