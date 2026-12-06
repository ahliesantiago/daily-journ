begin;

create extension if not exists pgtap with schema extensions;

select plan(6);

insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-0000-0000-00000000000a', 'a@example.com',
        '{"username": "first.user", "name": "First"}');

set local role authenticated;
set local "request.jwt.claims" to '{"sub": "00000000-0000-0000-0000-00000000000a"}';

select lives_ok(
  $$ insert into public.journal_entries (entry_date, body) values ('2026-12-07', 'A good day') $$,
  'an entry is written'
);
select results_eq(
  $$ select color from public.journal_entries $$, $$ values ('yellow') $$,
  'on a yellow note unless chosen'
);
select throws_ok(
  $$ insert into public.journal_entries (entry_date, body) values ('2026-12-07', 'Again') $$,
  '23505', null, 'a day has one entry'
);
select throws_ok(
  $$ insert into public.journal_entries (entry_date, title, body) values ('2026-12-08', ' ', '') $$,
  '23514', null, 'an empty entry is not kept'
);
set local "request.jwt.claims" to '{"sub": "00000000-0000-0000-0000-00000000000b"}';
select is_empty($$ select * from public.journal_entries $$, 'another account sees nothing');
set local role anon;
select throws_ok(
  $$ select * from public.journal_entries $$, '42501', null,
  'signed-out visitors cannot read the journal'
);

select * from finish();

rollback;
