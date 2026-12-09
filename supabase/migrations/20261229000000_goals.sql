-- Goals & Projects: items that blocks are linked to, each with a checklist of its own

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (btrim(title) <> '' and char_length(title) <= 200),
  description text not null default '' check (char_length(description) <= 5000),
  target_date date,
  status text not null default 'active' check (status in ('active', 'done', 'archived')),
  -- One level only: an item inside another can't hold items of its own
  parent_id uuid references public.goals (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (parent_id is null or parent_id <> id)
);

create table public.goal_checklist_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal_id uuid not null references public.goals (id) on delete cascade,
  title text not null check (btrim(title) <> '' and char_length(title) <= 500),
  done boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.block_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  block_id uuid not null references public.blocks (id) on delete cascade,
  goal_id uuid not null references public.goals (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (block_id, goal_id)
);

create index goals_parent_key on public.goals (parent_id);
create index goal_checklist_items_goal_key on public.goal_checklist_items (goal_id, position);
create index block_goals_goal_key on public.block_goals (goal_id);

-- Keeps items to one level: a parent of its own can't be inside another
create or replace function public.keep_goal_level()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.parent_id is null then
    return new;
  end if;
  if exists (select 1 from public.goals where id = new.parent_id and parent_id is not null) then
    raise exception 'An item inside another can''t hold items of its own';
  end if;
  if exists (select 1 from public.goals where parent_id = new.id) then
    raise exception 'An item holding others can''t go inside another';
  end if;
  return new;
end;
$$;

create trigger keep_goal_level
before insert or update of parent_id on public.goals
for each row execute function public.keep_goal_level();

do $$
declare
  t text;
begin
  foreach t in array array['goals', 'goal_checklist_items', 'block_goals'] loop
    execute format(
      'create trigger set_timestamps before insert or update on public.%I
       for each row execute function public.set_timestamps()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "Users manage their own rows" on public.%I
       for all to authenticated
       using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
    execute format('alter publication supabase_realtime add table public.%I', t);
  end loop;
end;
$$;

-- Splitting a series and detaching a day keep the links to items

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
    goal_unit, parent_id, parent_rule, parent_day, follows_parent, habit_id, replaced_by, ask_rating,
    rating_scale_id, counts_by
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
    source.replaced_by, source.ask_rating, source.rating_scale_id, source.counts_by
  )
  returning id into series;

  insert into public.block_tags (block_id, tag_id)
  select series, tag_id from public.block_tags where block_id = target;
  insert into public.block_categories (block_id, category_id)
  select series, category_id from public.block_categories where block_id = target;
  insert into public.block_goals (block_id, goal_id)
  select series, goal_id from public.block_goals where block_id = target;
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
  insert into public.block_goals (block_id, goal_id)
  select single, goal_id from public.block_goals where block_id = target;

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
