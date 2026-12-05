-- Changing a habit from a date onward keeps how it was before. Its parts stay one habit

alter table public.blocks
  -- The same for every part of one habit: the id its first part had. Empty until split
  add column habit_id uuid,
  -- The part that carries on from this one
  add column replaced_by uuid references public.blocks (id) on delete set null;

create index blocks_habit_key on public.blocks (habit_id) where habit_id is not null;
create index blocks_replaced_by_key on public.blocks (replaced_by) where replaced_by is not null;

-- A habit with no set schedule can be split without ever having had a start
create or replace function public.split_series(target uuid, from_day date)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  source public.blocks;
  series uuid;
  habit boolean;
begin
  select * into source from public.blocks
  where id = target and recurrence_kind <> 'none'
    and (start_date is not null or recurrence_kind <> 'schedule')
  for update;
  if not found then
    raise exception 'This block does not repeat';
  end if;
  if from_day <= source.start_date then
    return target;
  end if;
  select exists (
    select 1 from public.types
    where id = source.type_id and is_default and name = 'Habits'
  ) into habit;

  insert into public.blocks (
    title, type_id, description, priority_id, habit_direction, start_date, end_date,
    start_time, end_time, time_zone, pane_position, recurrence_kind, recurrence_rule,
    times_per_period, period, frequency_id, repeat_until, completion_kind, goal_amount,
    goal_unit, parent_id, parent_rule, parent_day, follows_parent, habit_id, replaced_by
  )
  values (
    source.title, source.type_id, source.description, source.priority_id,
    source.habit_direction, from_day, from_day + (source.end_date - source.start_date),
    source.start_time, source.end_time, source.time_zone, source.pane_position,
    source.recurrence_kind, source.recurrence_rule, source.times_per_period, source.period,
    source.frequency_id, source.repeat_until, source.completion_kind, source.goal_amount,
    source.goal_unit, source.parent_id, source.parent_rule, source.parent_day,
    source.follows_parent,
    case when habit then coalesce(source.habit_id, source.id) end,
    source.replaced_by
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
  -- Schedule templates add to the block as it is from now
  update public.schedule_template_items set block_id = series where block_id = target;
  update public.blocks
  set repeat_until = from_day - 1,
      habit_id = case when habit then coalesce(source.habit_id, source.id) end,
      replaced_by = case when habit then series end
  where id = target;
  return series;
end;
$$;
