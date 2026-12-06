-- Metric entries, and ratings of blocks

-- Metrics can also be answered yes or no
alter table public.metrics
  drop constraint metrics_kind_check,
  drop constraint metrics_check,
  add constraint metrics_kind_check check (kind in ('rating', 'number', 'yes_no')),
  add constraint metrics_check check (
    (kind = 'rating' and rating_max is not null and unit is null)
    or (kind = 'number' and rating_max is null)
    or (kind = 'yes_no' and rating_max is null and unit is null)
  );

-- What was recorded for a metric on a day
create table public.metric_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  metric_id uuid not null references public.metrics (id) on delete cascade,
  logged_on date not null,
  -- A rating's score, a number, or 1 for yes and 0 for no
  value numeric not null check (value between -1000000000 and 1000000000),
  note text not null default '' check (char_length(note) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (metric_id, logged_on)
);

create index metric_entries_day_key on public.metric_entries (user_id, logged_on);

create function public.check_metric_value()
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
        and (new.value <> trunc(new.value) or new.value < 1 or new.value > metric.rating_max)) then
    raise exception 'That value does not fit the metric' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger check_value before insert or update of value, metric_id on public.metric_entries
for each row execute function public.check_metric_value();

-- The scales blocks can be rated on, from worst to best. Each step is an emoji or a word
create table public.rating_scales (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 50),
  steps text[] not null check (
    cardinality(steps) between 2 and 10 and array_position(steps, '') is null
    and array_position(steps, null) is null
  ),
  -- Used by blocks that haven't chosen one. It can be changed but not removed
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index rating_scales_name_key on public.rating_scales (user_id, lower(name));
create unique index rating_scales_one_default_key on public.rating_scales (user_id)
where is_default;

create function public.keep_scale_default()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.is_default is distinct from old.is_default then
    raise exception 'The default scale cannot be changed this way';
  end if;
  return new;
end;
$$;

create trigger keep_default before update on public.rating_scales
for each row execute function public.keep_scale_default();

do $$
declare
  t text;
begin
  foreach t in array array['metric_entries', 'rating_scales'] loop
    execute format(
      'create trigger set_timestamps before insert or update on public.%I
       for each row execute function public.set_timestamps()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "Users read their own rows" on public.%I
       for select to authenticated using (user_id = (select auth.uid()))', t);
    execute format(
      'create policy "Users add their own rows" on public.%I
       for insert to authenticated with check (user_id = (select auth.uid()))', t);
    execute format(
      'create policy "Users change their own rows" on public.%I
       for update to authenticated
       using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
    execute format('alter publication supabase_realtime add table public.%I', t);
  end loop;
end;
$$;

create policy "Users delete their own rows" on public.metric_entries
for delete to authenticated using (user_id = (select auth.uid()));
create policy "Users delete their own custom scales" on public.rating_scales
for delete to authenticated using (user_id = (select auth.uid()) and not is_default);

-- Whether completing a block asks how it went, on which scale, and a one-time block's answer
alter table public.blocks
  add column ask_rating boolean not null default false,
  add column rating_scale_id uuid references public.rating_scales (id) on delete set null,
  add column rating smallint,
  -- How many steps the scale had when the rating was given
  add column rating_of smallint check (rating_of between 2 and 10),
  add column rating_note text not null default '' check (char_length(rating_note) <= 2000),
  add constraint rating_fits_scale check (
    (rating is null) = (rating_of is null) and rating between 1 and rating_of
  );

create index blocks_rating_scale_key on public.blocks (rating_scale_id)
where rating_scale_id is not null;

-- Each day of a repeating block has its own
alter table public.occurrences
  add column rating smallint,
  add column rating_of smallint check (rating_of between 2 and 10),
  add column rating_note text not null default '' check (char_length(rating_note) <= 2000),
  add constraint rating_fits_scale check (
    (rating is null) = (rating_of is null) and rating between 1 and rating_of
  );

-- The extra metrics, which unlike the first four can be removed, and the ready-made scales
create function public.seed_rating_defaults(target uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.metrics (user_id, name, kind, rating_max, icon, created_at) values
    (target, 'Stress', 'rating', 5, 'zap', now() + interval '5 ms'),
    (target, 'Physical health', 'rating', 5, 'activity', now() + interval '6 ms'),
    (target, 'Mental health', 'rating', 5, 'brain', now() + interval '7 ms'),
    (target, 'Headache', 'yes_no', null, 'thermometer', now() + interval '8 ms'),
    (target, 'Period', 'yes_no', null, 'droplet', now() + interval '9 ms')
  -- Keeps a metric the user already made under one of these names
  on conflict do nothing;

  insert into public.rating_scales (user_id, name, steps, is_default, created_at) values
    (target, 'Faces', array['😞', '🙁', '😐', '🙂', '😄'], true, now() + interval '1 ms'),
    (target, 'Stars', array['★', '★★', '★★★', '★★★★', '★★★★★'], false, now() + interval '2 ms'),
    (target, 'Numbers', array['1', '2', '3', '4', '5'], false, now() + interval '3 ms')
  on conflict do nothing;
$$;

create function public.seed_rating_defaults_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.seed_rating_defaults(new.user_id);
  return new;
end;
$$;

create trigger seed_rating_defaults
after insert on public.profiles
for each row execute function public.seed_rating_defaults_for_new_user();

select public.seed_rating_defaults(user_id) from public.profiles;

revoke execute on function public.seed_rating_defaults(uuid) from public, anon, authenticated;
revoke execute on function public.seed_rating_defaults_for_new_user()
  from public, anon, authenticated;

-- Splitting, removing and detaching days carry the ratings and how they are asked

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
    goal_unit, parent_id, parent_rule, parent_day, follows_parent, habit_id, replaced_by, ask_rating, rating_scale_id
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
    source.replaced_by, source.ask_rating, source.rating_scale_id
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

create or replace function public.remove_day(target uuid, day_on date, day_at time)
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
      duration_minutes = null, moved_to = null, rating = null, rating_of = null,
      rating_note = '';
$$;

create or replace function public.detach_day(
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
    goal_unit, parent_id, parent_rule, ask_rating, rating_scale_id, rating, rating_of,
    rating_note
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
    source.parent_id, source.parent_rule,
    coalesce((own ->> 'ask_rating')::boolean, source.ask_rating),
    case when own ? 'rating_scale_id' then (own ->> 'rating_scale_id')::uuid
         else source.rating_scale_id end,
    saved.rating, saved.rating_of, coalesce(saved.rating_note, '')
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
