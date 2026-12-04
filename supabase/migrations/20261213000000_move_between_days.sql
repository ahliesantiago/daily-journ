-- Moving blocks to other days.
-- One day of a repeating block can be moved on its own: it keeps `occurs_on`, the day the
-- series puts it on, and is shown on `moved_to`

alter table public.occurrences add column moved_to date;

create index occurrences_moved_key on public.occurrences (user_id, moved_to)
where moved_to is not null;

-- Moves a repeating block to other days, either all of it, or from a day on. The app works out
-- the new rule. Saved days move along, so their statuses stay with them
create function public.shift_series(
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
  where block_id = series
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

revoke execute on function public.shift_series(uuid, text, integer, integer, date, integer)
  from public, anon;
grant execute on function public.shift_series(uuid, text, integer, integer, date, integer)
  to authenticated;
