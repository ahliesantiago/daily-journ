-- Instances the user adds to a day from the Planning page, beside what a repeat rule gives.
-- Each is told apart by a few seconds past midnight in `occurs_at`, which no rule uses

alter table public.occurrences add column added boolean not null default false;

create index occurrences_added_key on public.occurrences (user_id, occurs_on) where added;

-- Changing or moving a series leaves what was added by hand alone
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
    where block_id = series and not added;
  end if;
  if change_pane then
    update public.blocks set pane_position = new_pane where id = series;
    update public.occurrences set pane_position = null where block_id = series and not added;
  end if;
end;
$$;

create or replace function public.shift_series(
  target uuid,
  new_rule text,
  -- Days the series' own start date moves
  start_shift integer,
  -- Days the saved instances move
  day_shift integer,
  -- Empty changes the whole series
  from_day date default null,
  -- For weekly blocks where only one weekday moves: that weekday, 1 for Monday
  moved_weekday integer default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  series uuid := target;
  -- Far enough that saved days can't meet while they are being moved
  aside constant integer := 100000;
begin
  if not exists (
    select 1 from public.blocks where id = target and recurrence_kind = 'schedule'
  ) then
    raise exception 'This block does not repeat';
  end if;
  if from_day is not null then
    series := public.split_series(target, from_day);
  end if;

  update public.blocks
  set recurrence_rule = new_rule,
      start_date = start_date + start_shift,
      end_date = end_date + start_shift,
      -- A series moved later ends later, so its last time isn't lost
      repeat_until = greatest(repeat_until + greatest(day_shift, 0), start_date + start_shift)
  where id = series and repeat_until is not null;
  update public.blocks
  set recurrence_rule = new_rule,
      start_date = start_date + start_shift,
      end_date = end_date + start_shift
  where id = series and repeat_until is null;

  update public.occurrences
  set occurs_on = occurs_on + aside
  where block_id = series and not added
    and (moved_weekday is null or extract(isodow from occurs_on) = moved_weekday);
  -- Anything saved where a moved day lands is out of date
  delete from public.occurrences old
  using public.occurrences moved
  where old.block_id = series and moved.block_id = series
    and moved.occurs_on > date '2200-01-01'
    and old.occurs_on = moved.occurs_on - aside + day_shift
    and old.occurs_at = moved.occurs_at;
  update public.occurrences
  set occurs_on = occurs_on - aside + day_shift
  where block_id = series and occurs_on > date '2200-01-01';

  return series;
end;
$$;
