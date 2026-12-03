-- Recurrence and completion goals for blocks.
-- Recurring blocks are stored as one block. Dated occurrences come with the calendar

-- General recurrence, for blocks without a fixed schedule: "Occasionally", "Frequently"...
create table public.frequencies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 50),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index frequencies_name_key on public.frequencies (user_id, lower(name));

create trigger set_timestamps
before insert or update on public.frequencies
for each row execute function public.set_timestamps();

alter table public.frequencies enable row level security;

create policy "Users manage their own frequencies"
on public.frequencies
for all
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

revoke all on table public.frequencies from anon, authenticated;
grant select, insert, update, delete on table public.frequencies to authenticated;

alter publication supabase_realtime add table public.frequencies;

alter table public.blocks
  -- none: one-time. schedule: every n hours, days, weeks, months or years.
  -- per_period: a number of times per day, week or month. general: a named frequency
  add column recurrence_kind text not null default 'none'
    check (recurrence_kind in ('none', 'schedule', 'per_period', 'general')),
  -- An iCalendar RRULE without an end, such as FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE
  add column recurrence_rule text
    check (recurrence_rule ~ '^FREQ=(HOURLY|DAILY|WEEKLY|MONTHLY|YEARLY)(;[A-Z]+=[A-Z0-9,-]+)*$'),
  add column times_per_period integer check (times_per_period between 1 and 100),
  add column period text check (period in ('day', 'week', 'month')),
  add column frequency_id uuid references public.frequencies (id) on delete restrict,
  -- The last day a recurring block repeats. Empty means it repeats without end
  add column repeat_until date,
  -- simple: marked as completed. goal: reach an amount, such as 2 km
  add column completion_kind text not null default 'simple'
    check (completion_kind in ('simple', 'goal')),
  add column goal_amount numeric check (goal_amount > 0 and goal_amount <= 1000000),
  add column goal_unit text check (char_length(btrim(goal_unit)) between 1 and 20),
  add constraint recurrence_fields_match_kind check (
    case recurrence_kind
      when 'none' then
        recurrence_rule is null and times_per_period is null and period is null
        and frequency_id is null and repeat_until is null
      when 'schedule' then
        recurrence_rule is not null and times_per_period is null and period is null
        and frequency_id is null
      when 'per_period' then
        recurrence_rule is null and times_per_period is not null and period is not null
        and frequency_id is null
      when 'general' then
        recurrence_rule is null and times_per_period is null and period is null
        and frequency_id is not null
    end
  ),
  add constraint repeat_until_not_before_start check (
    repeat_until is null or start_date is null or repeat_until >= start_date
  ),
  add constraint completion_fields_match_kind check (
    (completion_kind = 'simple' and goal_amount is null and goal_unit is null)
    or (completion_kind = 'goal' and goal_amount is not null and goal_unit is not null)
  );

create index blocks_frequency_key on public.blocks (frequency_id);

-- What a new account starts with. Run once, so anything the user removes stays removed
create function public.seed_frequency_defaults(target uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  -- Distinct creation times keep the list in this order
  insert into public.frequencies (user_id, name, created_at) values
    (target, 'Occasionally', now() + interval '1 ms'),
    (target, 'Regularly', now() + interval '2 ms'),
    (target, 'Frequently', now() + interval '3 ms');
$$;

create function public.seed_frequency_defaults_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.seed_frequency_defaults(new.user_id);
  return new;
end;
$$;

create trigger seed_frequency_defaults
after insert on public.profiles
for each row execute function public.seed_frequency_defaults_for_new_user();

-- An account made before this migration
select public.seed_frequency_defaults(user_id) from public.profiles;

revoke execute on function public.seed_frequency_defaults(uuid) from public, anon, authenticated;
revoke execute on function public.seed_frequency_defaults_for_new_user()
  from public, anon, authenticated;
