-- Metrics can also be a choice between named, colored options, such as feelings. A day holds
-- one option, recorded as its id. Options are never deleted, only marked removed, so their ids
-- aren't used again and days that chose one keep it

alter table public.metrics
  add column options jsonb,
  drop constraint metrics_kind_check,
  drop constraint metrics_check,
  add constraint metrics_kind_check check (kind in ('rating', 'number', 'yes_no', 'choice')),
  add constraint metrics_check check (
    (kind = 'rating' and rating_max is not null and unit is null and options is null)
    or (kind = 'number' and rating_max is null and options is null)
    or (kind = 'yes_no' and rating_max is null and unit is null and options is null)
    or (kind = 'choice' and rating_max is null and unit is null and options is not null)
  );

-- Each option is {"id": a whole number, "label": 1 to 30 characters, "color": a palette color},
-- and may be {"removed": true}. Ids are unique, and at least one option is still offered
create function public.check_metric_options()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  option jsonb;
  offered int := 0;
begin
  if new.options is null then
    return new;
  end if;
  if jsonb_typeof(new.options) <> 'array' or jsonb_array_length(new.options) > 40 then
    raise exception 'Those options do not fit a metric' using errcode = '23514';
  end if;
  for option in select * from jsonb_array_elements(new.options) loop
    if jsonb_typeof(option -> 'id') <> 'number'
      or (option ->> 'id')::numeric <> trunc((option ->> 'id')::numeric)
      or char_length(btrim(coalesce(option ->> 'label', ''))) not between 1 and 30
      or coalesce(option ->> 'color', '') not in
        ('red', 'orange', 'amber', 'green', 'teal', 'blue', 'violet', 'pink', 'gray', 'light')
      or jsonb_typeof(coalesce(option -> 'removed', 'false')) <> 'boolean' then
      raise exception 'Those options do not fit a metric' using errcode = '23514';
    end if;
    if not coalesce((option ->> 'removed')::boolean, false) then
      offered := offered + 1;
    end if;
  end loop;
  if offered = 0 or (
    select count(distinct value ->> 'id') from jsonb_array_elements(new.options)
  ) <> jsonb_array_length(new.options) then
    raise exception 'Those options do not fit a metric' using errcode = '23514';
  end if;
  -- An option once used keeps its id, so it can't be taken out of the list
  if tg_op = 'UPDATE' and old.options is not null and exists (
    select 1 from jsonb_array_elements(old.options) before
    where not exists (
      select 1 from jsonb_array_elements(new.options) after
      where after -> 'id' = before -> 'id'
    )
  ) then
    raise exception 'An option can be removed but not deleted' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger check_options before insert or update of options on public.metrics
for each row execute function public.check_metric_options();

-- A choice's value is the id of an option still offered. A day can keep a removed one
create or replace function public.check_metric_value()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  metric public.metrics;
begin
  select * into metric from public.metrics where id = new.metric_id;
  if (metric.kind = 'yes_no' and new.value not in (0, 1))
    or (metric.kind = 'rating'
        and (new.value <> trunc(new.value) or new.value < 1 or new.value > metric.rating_max))
    or (metric.kind = 'choice' and not exists (
      select 1 from jsonb_array_elements(metric.options) option
      where (option ->> 'id')::numeric = new.value
        and not coalesce((option ->> 'removed')::boolean, false)
    )) then
    raise exception 'That value does not fit the metric' using errcode = '23514';
  end if;
  return new;
end;
$$;

-- Everyone gets a Feeling metric to start from, which can be changed or removed
create function public.seed_feeling(target uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.metrics (user_id, name, kind, icon, options, created_at) values (
    target, 'Feeling', 'choice', 'smile',
    '[{"id": 1, "label": "Happy", "color": "amber"},
      {"id": 2, "label": "Calm", "color": "green"},
      {"id": 3, "label": "Sad", "color": "blue"},
      {"id": 4, "label": "Angry", "color": "red"},
      {"id": 5, "label": "Anxious", "color": "violet"}]'::jsonb,
    now() + interval '10 ms'
  )
  -- Keeps a metric the user already made under this name
  on conflict do nothing;
$$;

create function public.seed_feeling_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.seed_feeling(new.user_id);
  return new;
end;
$$;

create trigger seed_feeling
after insert on public.profiles
for each row execute function public.seed_feeling_for_new_user();

select public.seed_feeling(user_id) from public.profiles;

revoke execute on function public.seed_feeling(uuid) from public, anon, authenticated;
revoke execute on function public.seed_feeling_for_new_user() from public, anon, authenticated;
