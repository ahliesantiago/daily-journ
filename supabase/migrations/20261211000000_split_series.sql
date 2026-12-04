-- Splitting a repeating block into two parts is also needed on its own: when a parent is
-- split, its repeating sub-blocks are split too

-- Ends a series the day before `from_day` and starts a copy of it there. Gives back the id of
-- the part from that day on, which is the block itself when the day is its first
create function public.split_series(target uuid, from_day date)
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
    repeat_until, completion_kind, goal_amount, goal_unit, parent_id
  )
  values (
    source.title, source.type_id, source.description, source.priority_id,
    source.habit_direction, from_day, from_day + (source.end_date - source.start_date),
    source.start_time, source.end_time, source.time_zone, source.pane_position,
    source.recurrence_kind, source.recurrence_rule, source.repeat_until,
    source.completion_kind, source.goal_amount, source.goal_unit, source.parent_id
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
  update public.blocks set repeat_until = from_day - 1 where id = target;
  return series;
end;
$$;

revoke execute on function public.split_series(uuid, date) from public, anon;
grant execute on function public.split_series(uuid, date) to authenticated;

create or replace function public.change_series(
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
  series uuid := target;
begin
  if not exists (
    select 1 from public.blocks where id = target and recurrence_kind = 'schedule'
  ) then
    raise exception 'This block does not repeat';
  end if;

  if from_day is not null then
    series := public.split_series(target, from_day);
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
