begin;

create extension if not exists pgtap with schema extensions;

select plan(18);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000a', 'a@example.com');

set local role authenticated;
set local "request.jwt.claims" to '{"sub": "00000000-0000-0000-0000-00000000000a"}';

select lives_ok($$ insert into public.settings default values $$, 'settings can be created');
select is(
  (select matrix_urgent_days from public.settings), 2::smallint, 'a block is urgent within 2 days'
);
select is(
  (select matrix_important_priorities from public.settings), null::uuid[],
  'and the first two priorities are important, until chosen'
);
select throws_ok(
  $$ update public.settings set matrix_urgent_days = 100 $$, '23514', null,
  'urgent can reach up to 60 days ahead'
);
select is(
  (select group_order from public.settings), '{}'::jsonb, 'groups have no chosen order at first'
);
select throws_ok(
  $$ update public.settings set group_order = '[1]' $$, '23514', null,
  'the order of groups is a set of named lists'
);
select is(
  (select metrics_view from public.settings), 'carousel', 'metrics show one at a time at first'
);
select throws_ok(
  $$ update public.settings set metrics_view = 'list' $$, '23514', null,
  'metrics show one at a time or as a grid'
);
select is(
  (select default_duration_minutes from public.settings), 30, 'blocks last 30 minutes by default'
);
select lives_ok(
  $$ update public.settings set default_duration_minutes = 45 $$,
  'the default duration can be changed'
);
select throws_ok(
  $$ update public.settings set default_duration_minutes = 0 $$,
  '23514',
  null,
  'the default duration must be at least 5 minutes'
);

select results_eq(
  $$ select theme_color, completed_display, skipped_display, cancelled_display from public.settings $$,
  $$ values ('blue', 'gray_out', 'cross_out', 'gray_out') $$,
  'the theme is blue, with completed grayed out, skipped crossed out and cancelled grayed out'
);
select lives_ok(
  $$ update public.settings set theme_color = 'teal', cancelled_display = 'hide' $$,
  'the theme color and display choices can be changed'
);
select throws_ok(
  $$ update public.settings set theme_color = 'pink' $$,
  '23514',
  null,
  'the theme color must be one the app offers'
);
select throws_ok(
  $$ update public.settings set completed_display = 'blink' $$,
  '23514',
  null,
  'a display choice must be one the app offers'
);
select throws_ok(
  $$ update public.settings set skipped_display = null $$,
  '23502',
  null,
  'a display choice cannot be empty'
);

update public.settings set week_starts_on = 'sunday';
select is(
  (select week_starts_on from public.settings), 'sunday', 'weeks can start on Sunday'
);
select throws_ok(
  $$ update public.settings set week_starts_on = 'friday' $$,
  '23514',
  null,
  'weeks start on Monday or Sunday'
);

select * from finish();

rollback;
