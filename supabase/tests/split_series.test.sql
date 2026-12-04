begin;

create extension if not exists pgtap with schema extensions;

select plan(5);

insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-0000-0000-00000000000a', 'a@example.com',
        '{"username": "first.user", "name": "First"}');

set local role authenticated;
set local "request.jwt.claims" to '{"sub": "00000000-0000-0000-0000-00000000000a"}';

insert into public.blocks (id, title, type_id, start_date, recurrence_kind, recurrence_rule)
select '10000000-0000-0000-0000-000000000001', 'Daily', id, '2026-12-01', 'schedule', 'FREQ=DAILY'
from public.types limit 1;

select is(
  public.split_series('10000000-0000-0000-0000-000000000001', '2026-12-01'),
  '10000000-0000-0000-0000-000000000001'::uuid,
  'splitting at the first day changes nothing'
);
select isnt(
  public.split_series('10000000-0000-0000-0000-000000000001', '2026-12-05'),
  '10000000-0000-0000-0000-000000000001'::uuid,
  'splitting later gives a new part'
);
select results_eq(
  $$ select start_date, repeat_until from public.blocks order by start_date $$,
  $$ values ('2026-12-01'::date, '2026-12-04'::date), ('2026-12-05'::date, null) $$,
  'the first part stops the day before the second starts'
);
select throws_ok(
  $$ select public.split_series(gen_random_uuid(), '2026-12-05') $$,
  'P0001',
  'This block does not repeat',
  'only repeating blocks can be split'
);
set local role anon;
select throws_ok(
  $$ select public.split_series('10000000-0000-0000-0000-000000000001', '2026-12-09') $$,
  '42501',
  null,
  'signed-out visitors cannot split blocks'
);

select * from finish();

rollback;
