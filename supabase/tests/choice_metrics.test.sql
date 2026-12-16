begin;

create extension if not exists pgtap with schema extensions;

select plan(14);

insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-0000-0000-00000000000a', 'a@example.com',
        '{"username": "first.user", "name": "First"}');

set local role authenticated;
set local "request.jwt.claims" to '{"sub": "00000000-0000-0000-0000-00000000000a"}';

select results_eq(
  $$ select kind, jsonb_array_length(options) from public.metrics where name = 'Feeling' $$,
  $$ values ('choice', 5) $$,
  'a new account starts with a Feeling choice of five options'
);

select lives_ok(
  $$ insert into public.metric_entries (metric_id, logged_on, value)
     select id, '2026-12-07', 3 from public.metrics where name = 'Feeling' $$,
  'a day records one of the options'
);
select throws_ok(
  $$ insert into public.metric_entries (metric_id, logged_on, value)
     select id, '2026-12-08', 9 from public.metrics where name = 'Feeling' $$,
  '23514', null, 'but not an option the metric lacks'
);

select lives_ok(
  $$ update public.metrics
     set options = jsonb_set(options, '{2,removed}', 'true')
     where name = 'Feeling' $$,
  'an option can be removed'
);
select results_eq(
  $$ select value from public.metric_entries $$,
  $$ values (3::numeric) $$,
  'and days that chose it keep it'
);
select lives_ok(
  $$ update public.metric_entries set note = 'Rainy' $$,
  'and can still change their note'
);
select throws_ok(
  $$ insert into public.metric_entries (metric_id, logged_on, value)
     select id, '2026-12-08', 3 from public.metrics where name = 'Feeling' $$,
  '23514', null, 'but no new day can choose it'
);
select throws_ok(
  $$ update public.metrics set options = options - 2 where name = 'Feeling' $$,
  '23514', 'An option can be removed but not deleted', 'an option cannot be taken out of the list'
);
select throws_ok(
  $$ update public.metrics
     set options = options || '[{"id": 1, "label": "Again", "color": "red"}]'
     where name = 'Feeling' $$,
  '23514', null, 'ids are not repeated'
);
select throws_ok(
  $$ update public.metrics
     set options = options || '[{"id": 6, "label": "Odd", "color": "black"}]'
     where name = 'Feeling' $$,
  '23514', null, 'colors come from the palette'
);
select throws_ok(
  $$ insert into public.metrics (name, kind, options)
     values ('Empty', 'choice', '[{"id": 1, "label": "Gone", "color": "red", "removed": true}]') $$,
  '23514', null, 'a choice offers at least one option'
);
select throws_ok(
  $$ insert into public.metrics (name, kind) values ('Bare', 'choice') $$,
  '23514', null, 'a choice has options'
);
select throws_ok(
  $$ insert into public.metrics (name, kind, rating_max, options)
     values ('Mixed', 'rating', 5, '[{"id": 1, "label": "One", "color": "red"}]') $$,
  '23514', null, 'other kinds have no options'
);
select lives_ok(
  $$ insert into public.metrics (name, kind, options)
     values ('Weather', 'choice', '[{"id": 1, "label": "Sunny", "color": "amber"},
                                     {"id": 2, "label": "Rainy", "color": "light"}]') $$,
  'a new choice can be made'
);

select * from finish();
rollback;
