-- Habit tracking: how much was done each day, and when a parent habit counts as done

alter table public.blocks
  -- For a habit with sub-habits: whether all of them complete it, or any one
  add column parent_rule text not null default 'all' check (parent_rule in ('all', 'any'));

-- The amount recorded for a block on a day: minutes, kilometres, or how many times
create table public.block_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  block_id uuid not null references public.blocks (id) on delete cascade,
  logged_on date not null,
  amount numeric not null check (amount >= 0 and amount <= 1000000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (block_id, logged_on)
);

create index block_progress_day_key on public.block_progress (user_id, logged_on);

create trigger set_timestamps
before insert or update on public.block_progress
for each row execute function public.set_timestamps();

alter table public.block_progress enable row level security;

create policy "Users manage their own progress"
on public.block_progress
for all
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

revoke all on table public.block_progress from anon, authenticated;
grant select, insert, update, delete on table public.block_progress to authenticated;

alter publication supabase_realtime add table public.block_progress;

-- Adds to a day's amount in one step, so taps from two devices both count. Never below zero.
-- Gives back the new amount
create function public.add_progress(target uuid, day date, delta numeric)
returns numeric
language sql
security invoker
set search_path = ''
as $$
  insert into public.block_progress as saved (block_id, logged_on, amount)
  values (target, day, greatest(delta, 0))
  on conflict (block_id, logged_on)
  do update set amount = greatest(saved.amount + delta, 0)
  returning amount;
$$;

revoke execute on function public.add_progress(uuid, date, numeric) from public, anon;
grant execute on function public.add_progress(uuid, date, numeric) to authenticated;

-- A series split in two keeps its rule, and the later part takes the later amounts
create or replace function public.split_series(target uuid, from_day date)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  source public.blocks;
  series uuid;
begin
  select * into source from public.blocks
  where id = target and recurrence_kind = 'schedule'
  for update;
  if not found then
    raise exception 'This block does not repeat';
  end if;
  if from_day <= source.start_date then
    return target;
  end if;

  insert into public.blocks (
    title, type_id, description, priority_id, habit_direction, start_date, end_date,
    start_time, end_time, time_zone, pane_position, recurrence_kind, recurrence_rule,
    repeat_until, completion_kind, goal_amount, goal_unit, parent_id, parent_rule
  )
  values (
    source.title, source.type_id, source.description, source.priority_id,
    source.habit_direction, from_day, from_day + (source.end_date - source.start_date),
    source.start_time, source.end_time, source.time_zone, source.pane_position,
    source.recurrence_kind, source.recurrence_rule, source.repeat_until,
    source.completion_kind, source.goal_amount, source.goal_unit, source.parent_id,
    source.parent_rule
  )
  returning id into series;

  insert into public.block_tags (block_id, tag_id)
  select series, tag_id from public.block_tags where block_id = target;
  insert into public.block_categories (block_id, category_id)
  select series, category_id from public.block_categories where block_id = target;
  insert into public.block_relations (block_a, block_b)
  select least(series, other), greatest(series, other)
  from (
    select case when block_a = target then block_b else block_a end as other
    from public.block_relations where target in (block_a, block_b)
  ) related;

  update public.occurrences set block_id = series
  where block_id = target and occurs_on >= from_day;
  update public.block_progress set block_id = series
  where block_id = target and logged_on >= from_day;
  update public.blocks set repeat_until = from_day - 1 where id = target;
  return series;
end;
$$;
