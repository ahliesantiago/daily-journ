begin;

create extension if not exists pgtap with schema extensions;

select plan(9);

insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-0000-0000-00000000000a', 'a@example.com',
        '{"username": "first.user", "name": "First"}');

set local role authenticated;
set local "request.jwt.claims" to '{"sub": "00000000-0000-0000-0000-00000000000a"}';

insert into public.blocks (id, title, type_id, start_date, recurrence_kind, recurrence_rule, parent_rule)
select '10000000-0000-0000-0000-000000000001', 'Skincare', id, '2026-12-01', 'schedule',
       'FREQ=DAILY', 'any'
from public.types where name = 'Habits';

select is(
  public.add_progress('10000000-0000-0000-0000-000000000001', '2026-12-07', 1), 1::numeric,
  'a first amount is saved'
);
select is(
  public.add_progress('10000000-0000-0000-0000-000000000001', '2026-12-07', 2.5), 3.5::numeric,
  'more is added to it'
);
select is(
  public.add_progress('10000000-0000-0000-0000-000000000001', '2026-12-07', -10), 0::numeric,
  'and it never goes below zero'
);
select is(
  public.add_progress('10000000-0000-0000-0000-000000000001', '2026-12-08', -1), 0::numeric,
  'even as the first amount'
);
select public.add_progress('10000000-0000-0000-0000-000000000001', '2026-12-02', 4);
select throws_ok(
  $$ update public.block_progress set amount = -1 $$,
  '23514',
  null,
  'amounts cannot be negative'
);

select public.split_series('10000000-0000-0000-0000-000000000001', '2026-12-05');
select is(
  (select count(*) from public.blocks where parent_rule = 'any'), 2::bigint,
  'both parts of a split series keep the rule'
);
select results_eq(
  $$ select logged_on from public.block_progress
     where block_id = '10000000-0000-0000-0000-000000000001' $$,
  $$ values ('2026-12-02'::date) $$,
  'and later amounts move to the later part'
);
select throws_ok(
  $$ update public.blocks set parent_rule = 'most' $$,
  '23514',
  null,
  'the rule is all or any'
);

set local role anon;
select throws_ok(
  $$ select public.add_progress(gen_random_uuid(), '2026-12-07', 1) $$,
  '42501',
  null,
  'signed-out visitors cannot record amounts'
);

select * from finish();

rollback;
