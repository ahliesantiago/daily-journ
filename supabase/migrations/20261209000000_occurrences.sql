-- One dated instance of a block that repeats on a schedule. A row is saved only when
-- that day differs from the series: it has a status, or was moved, resized or repositioned

create table public.occurrences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  block_id uuid not null references public.blocks (id) on delete cascade,
  -- Which instance: the day the series puts it on. For hourly blocks, also the time.
  -- Other blocks use midnight, so changing the series' time keeps each day's status
  occurs_on date not null,
  occurs_at time not null default '00:00',
  status text check (status in ('completed', 'skipped', 'cancelled')),
  -- Set when this day's time differs from the series
  start_time time,
  duration_minutes integer check (duration_minutes between 1 and 44640),
  pane_position integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (block_id, occurs_on, occurs_at),
  constraint duration_needs_start_time check (duration_minutes is null or start_time is not null)
);

create trigger set_timestamps
before insert or update on public.occurrences
for each row execute function public.set_timestamps();

alter table public.occurrences enable row level security;

create policy "Users manage their own occurrences"
on public.occurrences
for all
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

revoke all on table public.occurrences from anon, authenticated;
grant select, insert, update, delete on table public.occurrences to authenticated;

alter publication supabase_realtime add table public.occurrences;

-- A postponed block keeps its times without a date, including ones that cross midnight
alter table public.blocks
  drop constraint end_after_start,
  add constraint end_after_start check (
    end_time is null or start_date is null or end_time > start_time
    or coalesce(end_date > start_date, false)
  );

-- Changes the time or position of a repeating block, either for all of it, or from a day on.
-- From a day on, the series is split in two: the old one stops the day before
create function public.change_series(
  target uuid,
  -- Empty changes the whole series
  from_day date default null,
  change_time boolean default false,
  new_start time default null,
  -- Empty when the block has no end of its own
  new_end time default null,
  -- Days from the start date to the end date
  new_end_days integer default null,
  change_pane boolean default false,
  new_pane integer default null
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  source public.blocks;
  series uuid := target;
begin
  select * into source from public.blocks
  where id = target and recurrence_kind = 'schedule'
  for update;
  if not found then
    raise exception 'This block does not repeat';
  end if;

  if from_day is not null and from_day > source.start_date then
    insert into public.blocks (
      title, type_id, description, priority_id, habit_direction, start_date, end_date,
      start_time, end_time, time_zone, pane_position, recurrence_kind, recurrence_rule,
      repeat_until, completion_kind, goal_amount, goal_unit
    )
    values (
      source.title, source.type_id, source.description, source.priority_id,
      source.habit_direction, from_day, from_day + (source.end_date - source.start_date),
      source.start_time, source.end_time, source.time_zone, source.pane_position,
      source.recurrence_kind, source.recurrence_rule, source.repeat_until,
      source.completion_kind, source.goal_amount, source.goal_unit
    )
    returning id into series;

    insert into public.block_tags (block_id, tag_id)
    select series, tag_id from public.block_tags where block_id = target;
    insert into public.block_categories (block_id, category_id)
    select series, category_id from public.block_categories where block_id = target;

    update public.occurrences set block_id = series
    where block_id = target and occurs_on >= from_day;
    update public.blocks set repeat_until = from_day - 1 where id = target;
  end if;

  -- The new time or position applies to every day of the series, moved ones included
  if change_time then
    update public.blocks
    set start_time = new_start,
        end_time = new_end,
        end_date = case when new_end is null then null else start_date + new_end_days end
    where id = series;
    update public.occurrences set start_time = null, duration_minutes = null
    where block_id = series;
  end if;
  if change_pane then
    update public.blocks set pane_position = new_pane where id = series;
    update public.occurrences set pane_position = null where block_id = series;
  end if;
end;
$$;

revoke execute on function public.change_series(uuid, date, boolean, time, time, integer, boolean, integer)
  from public, anon;
grant execute on function public.change_series(uuid, date, boolean, time, time, integer, boolean, integer)
  to authenticated;
