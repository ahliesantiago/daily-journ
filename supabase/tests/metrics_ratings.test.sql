begin;

create extension if not exists pgtap with schema extensions;

select plan(16);

insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-0000-0000-00000000000a', 'a@example.com',
        '{"username": "first.user", "name": "First"}');

set local role authenticated;
set local "request.jwt.claims" to '{"sub": "00000000-0000-0000-0000-00000000000a"}';

select results_eq(
  $$ select name, is_default, cardinality(steps) from public.rating_scales order by created_at $$,
  $$ values ('Faces', true, 5), ('Stars', false, 5), ('Numbers', false, 5) $$,
  'a new account starts with three scales, faces being the usual one'
);
select lives_ok($$ delete from public.metrics where name = 'Period' $$, 'the extra metrics can be removed');
select is_empty($$ select 1 from public.metrics where name = 'Period' $$, 'and stay removed');

select lives_ok(
  $$ insert into public.metric_entries (metric_id, logged_on, value, note)
     select id, '2026-12-07', 1, 'After lunch' from public.metrics where name = 'Headache' $$,
  'a yes or no is recorded'
);
select throws_ok(
  $$ insert into public.metric_entries (metric_id, logged_on, value)
     select id, '2026-12-08', 2 from public.metrics where name = 'Headache' $$,
  '23514', null, 'a yes or no takes nothing else'
);
select throws_ok(
  $$ insert into public.metric_entries (metric_id, logged_on, value)
     select id, '2026-12-07', 6 from public.metrics where name = 'Mood' $$,
  '23514', null, 'a rating stays within its scale'
);
select throws_ok(
  $$ insert into public.metric_entries (metric_id, logged_on, value)
     select id, '2026-12-07', 0 from public.metrics where name = 'Headache' $$,
  '23505', null, 'a metric has one value a day'
);

select throws_ok(
  $$ insert into public.rating_scales (name, steps) values ('One', array['x']) $$,
  '23514', null, 'a scale needs two steps'
);
select lives_ok($$ delete from public.rating_scales where is_default $$, 'removing the usual scale');
select is((select count(*) from public.rating_scales), 3::bigint, 'does nothing');

insert into public.blocks (
  id, title, type_id, start_date, recurrence_kind, recurrence_rule, ask_rating, rating_scale_id
)
select '10000000-0000-0000-0000-000000000001', 'Run', t.id, '2026-12-01', 'schedule',
       'FREQ=DAILY', true, s.id
from public.types t, public.rating_scales s where t.name = 'Tasks' and s.name = 'Stars';
insert into public.occurrences (block_id, occurs_on, status, rating, rating_of, rating_note)
values ('10000000-0000-0000-0000-000000000001', '2026-12-10', 'completed', 4, 5, 'Good');

select throws_ok(
  $$ update public.occurrences set rating = 6 $$, '23514', null, 'a rating is within its steps'
);

create temporary table later as
select public.split_series('10000000-0000-0000-0000-000000000001', '2026-12-08') as id;
select results_eq(
  $$ select ask_rating, rating_scale_id is not null from public.blocks
     where id = (select id from later) $$,
  $$ values (true, true) $$,
  'the later part of a series asks the same way'
);
select results_eq(
  $$ select block_id = (select id from later), rating from public.occurrences $$,
  $$ values (true, 4::smallint) $$,
  'and takes its days'' ratings'
);

create temporary table single as
select public.detach_day((select id from later), '2026-12-10', '00:00', '2026-12-10', null,
                         null, null, null) as id;
select results_eq(
  $$ select rating, rating_note, ask_rating from public.blocks
     where id = (select id from single) $$,
  $$ values (4::smallint, 'Good', true) $$,
  'a detached day keeps its rating'
);
select is_empty(
  $$ select 1 from public.occurrences where rating is not null $$,
  'and leaves none behind'
);

set local role anon;
select throws_ok($$ select * from public.metric_entries $$, '42501', null, 'signed-out visitors cannot read entries');

select * from finish();

rollback;
