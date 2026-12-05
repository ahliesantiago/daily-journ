-- Habits are set up once and used again and again: each time one is done is a record of
-- its own. So a habit never is a one-time block, apart from a sub-habit added for a single
-- day of its parent

-- A habit with no set schedule needs no frequency. The app still asks one of other blocks
alter table public.blocks
  drop constraint recurrence_fields_match_kind,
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
    end
  );

-- Carries existing habits and their history over
create function public.convert_habits_to_records()
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  habit_types uuid[];
begin
  select array_agg(id) into habit_types from public.types
  where is_default and name = 'Habits';

  -- Positive is what a habit is unless it says otherwise
  update public.blocks set habit_direction = 'positive'
  where type_id = any (habit_types) and habit_direction is null;

  -- A one-time habit's date, time and status become a record of that day. One finished
  -- without a date is recorded on the day it was last changed
  insert into public.occurrences (
    user_id, block_id, occurs_on, occurs_at, added, status, start_time, duration_minutes
  )
  select b.user_id, b.id, day::date, time '00:00:01', true, b.status, b.start_time,
    case when b.end_time is not null then nullif(greatest(least(
      (coalesce(b.end_date, b.start_date) - b.start_date) * 1440
      + (extract(epoch from b.end_time - b.start_time) / 60)::integer, 44640), 0), 0)
    end
  from public.blocks b
  cross join lateral generate_series(
    coalesce(b.start_date, b.updated_at::date),
    -- A habit without times that lasted several days has a record for each
    case when b.start_time is null and b.start_date is not null
      then coalesce(b.end_date, b.start_date)
      else coalesce(b.start_date, b.updated_at::date)
    end,
    interval '1 day'
  ) as day
  where b.type_id = any (habit_types) and b.recurrence_kind = 'none' and b.parent_day is null
    and (b.start_date is not null or b.status is not null)
  on conflict (block_id, occurs_on, occurs_at) do nothing;

  update public.blocks
  set recurrence_kind = 'general', status = null,
      end_date = case when start_time is null then null else end_date end
  where type_id = any (habit_types) and recurrence_kind = 'none' and parent_day is null;

  -- Habits counted in times now count their records, so each recorded time becomes one
  with counted as (
    select p.id, p.user_id, p.block_id, p.logged_on,
      least(floor(p.amount)::integer, 50) - (
        select count(*)::integer from public.occurrences o
        where o.block_id = p.block_id and o.occurs_on = p.logged_on
          and o.status = 'completed'
      ) as missing,
      coalesce((
        select max(extract(epoch from o.occurs_at))::integer from public.occurrences o
        where o.block_id = p.block_id and o.occurs_on = p.logged_on and o.added
      ), 0) as taken
    from public.block_progress p
    join public.blocks b on b.id = p.block_id
    where b.type_id = any (habit_types) and b.habit_direction = 'positive'
      and b.completion_kind = 'simple'
      and (b.recurrence_kind = 'general'
           or (b.recurrence_kind = 'per_period' and b.period <> 'day'))
  ),
  recorded as (
    insert into public.occurrences (user_id, block_id, occurs_on, occurs_at, added, status)
    select user_id, block_id, logged_on,
      time '00:00' + make_interval(secs => taken + n), true, 'completed'
    from counted cross join lateral generate_series(1, greatest(missing, 0)) as n
    returning 1
  )
  delete from public.block_progress where id in (select id from counted);

end;
$$;

revoke execute on function public.convert_habits_to_records() from public, anon, authenticated;

select public.convert_habits_to_records();
