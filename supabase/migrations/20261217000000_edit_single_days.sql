-- Editing one day of a repeating block: its own details, taking it out of the series, or
-- deleting it. And sub-blocks that belong to one day of their parent, or to every day

alter table public.occurrences
  -- A deleted day. The repeat rule still names it, so it has to be remembered
  add column removed boolean not null default false,
  -- What this day has in place of the series' own, such as {"title": "Long run"}.
  -- Times and dates have their own columns, apart from having no time at all
  add column overrides jsonb check (jsonb_typeof(overrides) = 'object');

alter table public.blocks
  -- For a sub-block of a repeating block: the one day of the parent it belongs to
  add column parent_day date,
  -- Whether it is on every day of its parent, and takes on changes to how that repeats
  add column follows_parent boolean not null default false;

-- Splitting now works for every kind of repeat, not only schedules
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
  where id = target and recurrence_kind <> 'none' and start_date is not null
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
    times_per_period, period, frequency_id, repeat_until, completion_kind, goal_amount,
    goal_unit, parent_id, parent_rule, parent_day, follows_parent
  )
  values (
    source.title, source.type_id, source.description, source.priority_id,
    source.habit_direction, from_day, from_day + (source.end_date - source.start_date),
    source.start_time, source.end_time, source.time_zone, source.pane_position,
    source.recurrence_kind, source.recurrence_rule, source.times_per_period, source.period,
    source.frequency_id, source.repeat_until, source.completion_kind, source.goal_amount,
    source.goal_unit, source.parent_id, source.parent_rule, source.parent_day,
    source.follows_parent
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

-- Takes a day out of a series: it is no longer on that day
create function public.remove_day(target uuid, day_on date, day_at time)
returns void
language sql
security invoker
set search_path = ''
as $$
  -- A day added by hand has nothing in the repeat rule to remember
  delete from public.occurrences
  where block_id = target and occurs_on = day_on and occurs_at = day_at and added;

  insert into public.occurrences (block_id, occurs_on, occurs_at, removed)
  select target, day_on, day_at, true
  -- Added days are told apart by seconds, which no rule uses
  where extract(second from day_at) = 0
  on conflict (block_id, occurs_on, occurs_at) do update
  set removed = true, status = null, overrides = null, start_time = null,
      duration_minutes = null, moved_to = null;
$$;

-- Makes one day of a repeating block into a block of its own. Its status and amount go
-- with it, as do the sub-blocks that belong to that day only. Gives the new block's id.
-- The app works out the day's dates and times
create function public.detach_day(
  target uuid,
  day_on date,
  day_at time,
  new_start_date date,
  new_end_date date,
  new_start_time time,
  new_end_time time,
  new_time_zone text
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  source public.blocks;
  saved public.occurrences;
  own jsonb;
  single uuid;
  -- A block repeating within a day shares its amount between the day's instances
  hourly boolean;
begin
  select * into source from public.blocks
  where id = target and recurrence_kind <> 'none'
  for update;
  if not found then
    raise exception 'This block does not repeat';
  end if;
  hourly := coalesce(source.recurrence_rule like 'FREQ=HOURLY%', false);
  select * into saved from public.occurrences
  where block_id = target and occurs_on = day_on and occurs_at = day_at;
  own := coalesce(saved.overrides, '{}'::jsonb);

  insert into public.blocks (
    title, type_id, description, priority_id, habit_direction, start_date, end_date,
    start_time, end_time, time_zone, pane_position, status, completion_kind, goal_amount,
    goal_unit, parent_id, parent_rule
  )
  values (
    coalesce(own ->> 'title', source.title),
    coalesce((own ->> 'type_id')::uuid, source.type_id),
    coalesce(own ->> 'description', source.description),
    case when own ? 'priority_id' then (own ->> 'priority_id')::uuid
         else source.priority_id end,
    case when own ? 'habit_direction' then own ->> 'habit_direction'
         else source.habit_direction end,
    new_start_date, new_end_date, new_start_time, new_end_time, new_time_zone,
    coalesce(saved.pane_position, source.pane_position),
    saved.status,
    coalesce(own ->> 'completion_kind', source.completion_kind),
    case when own ? 'completion_kind' then (own ->> 'goal_amount')::numeric
         else source.goal_amount end,
    case when own ? 'completion_kind' then own ->> 'goal_unit' else source.goal_unit end,
    source.parent_id, source.parent_rule
  )
  returning id into single;

  insert into public.block_tags (block_id, tag_id)
  select single, id from public.tags
  where case when own ? 'tag_ids' then own -> 'tag_ids' ? id::text
             else id in (select tag_id from public.block_tags where block_id = target) end;
  insert into public.block_categories (block_id, category_id)
  select single, id from public.categories
  where case when own ? 'category_ids' then own -> 'category_ids' ? id::text
             else id in (select category_id from public.block_categories
                         where block_id = target) end;

  -- An amount is for the whole day, so a day added beside others leaves it behind
  if not hourly and not coalesce(saved.added, false) then
    update public.block_progress set block_id = single, logged_on = new_start_date
    where block_id = target and logged_on = day_on;
  end if;

  -- Sub-blocks of this day only move to the new block. Ones of the whole series stay
  update public.blocks
  set parent_id = single, parent_day = null
  where parent_id = target and recurrence_kind = 'none'
    and coalesce(parent_day, start_date) in (day_on, new_start_date)
    and (parent_day is null or parent_day = day_on);

  -- Those on every day of the parent leave this day along with it
  perform public.remove_day(id, day_on, day_at) from public.blocks
  where parent_id = target and follows_parent;
  perform public.remove_day(target, day_on, day_at);
  return single;
end;
$$;

revoke execute on function public.remove_day(uuid, date, time) from public, anon;
grant execute on function public.remove_day(uuid, date, time) to authenticated;
revoke execute on function public.detach_day(uuid, date, time, date, date, time, time, text)
  from public, anon;
grant execute on function public.detach_day(uuid, date, time, date, date, time, time, text)
  to authenticated;
