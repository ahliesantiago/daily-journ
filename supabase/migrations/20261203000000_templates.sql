-- Lists managed on the Templates page: tags, categories, types, priorities and metrics.
-- Names are unique per user, ignoring capitals.

-- Colors are picked from a fixed palette that the app defines
create domain public.template_color as text
check (value in ('red', 'orange', 'amber', 'green', 'teal', 'blue', 'violet', 'pink', 'gray'));

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 50),
  color public.template_color not null default 'blue',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 50),
  color public.template_color not null default 'blue',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.types (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 50),
  description text not null default '' check (char_length(description) <= 300),
  -- The default types cannot be removed or renamed
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.priorities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 50),
  -- Lowest number first. Decides where overlapping blocks are placed
  position integer not null,
  -- The "None" priority cannot be removed
  is_none boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 50),
  kind text not null check (kind in ('rating', 'number')),
  -- A rating is out of this number
  rating_max integer check (rating_max between 2 and 10),
  -- What a number is measured in, such as kg
  unit text check (char_length(unit) <= 20),
  -- One of the icons the app offers. Empty means no icon
  icon text check (char_length(icon) <= 30),
  -- The default metrics can be changed but not removed
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (kind = 'rating' and rating_max is not null and unit is null)
    or (kind = 'number' and rating_max is null)
  )
);

create unique index tags_name_key on public.tags (user_id, lower(name));
create unique index categories_name_key on public.categories (user_id, lower(name));
create unique index types_name_key on public.types (user_id, lower(name));
create unique index priorities_name_key on public.priorities (user_id, lower(name));
create unique index priorities_one_none_key on public.priorities (user_id) where is_none;
create unique index metrics_name_key on public.metrics (user_id, lower(name));

-- Rules that hold even for requests that bypass the app
create function public.keep_type_defaults()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.is_default is distinct from old.is_default
    or (old.is_default and new.name is distinct from old.name) then
    raise exception 'The default types cannot be renamed';
  end if;
  return new;
end;
$$;

create function public.keep_priority_none()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.is_none is distinct from old.is_none then
    raise exception 'The None priority cannot be changed';
  end if;
  return new;
end;
$$;

create function public.keep_metric_defaults()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.is_default is distinct from old.is_default then
    raise exception 'The default metrics cannot be changed this way';
  end if;
  -- Entries recorded later depend on what kind of value a metric holds
  if new.kind is distinct from old.kind then
    raise exception 'A metric cannot change kind';
  end if;
  return new;
end;
$$;

create trigger keep_defaults before update on public.types
for each row execute function public.keep_type_defaults();
create trigger keep_none before update on public.priorities
for each row execute function public.keep_priority_none();
create trigger keep_defaults before update on public.metrics
for each row execute function public.keep_metric_defaults();

-- The standard setup for each table
do $$
declare
  t text;
begin
  foreach t in array array['tags', 'categories', 'types', 'priorities', 'metrics'] loop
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

-- Rows that must stay can't be deleted
create policy "Users delete their own rows" on public.tags
for delete to authenticated using (user_id = (select auth.uid()));
create policy "Users delete their own rows" on public.categories
for delete to authenticated using (user_id = (select auth.uid()));
create policy "Users delete their own custom types" on public.types
for delete to authenticated using (user_id = (select auth.uid()) and not is_default);
create policy "Users delete priorities other than None" on public.priorities
for delete to authenticated using (user_id = (select auth.uid()) and not is_none);
create policy "Users delete their own custom metrics" on public.metrics
for delete to authenticated using (user_id = (select auth.uid()) and not is_default);

-- What a new account starts with. Run once, so anything the user removes stays removed
create function public.seed_template_defaults(target uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.tags (user_id, name, color) values
    (target, 'hygiene', 'teal'), (target, 'skincare', 'pink'), (target, 'cardio', 'red'),
    (target, 'music', 'violet'), (target, 'planning', 'blue');

  insert into public.categories (user_id, name, color) values
    (target, 'Work', 'blue'), (target, 'Learning', 'violet'), (target, 'Chores', 'amber'),
    (target, 'Health', 'green'), (target, 'Hobby', 'orange');

  -- Distinct creation times keep the list in this order
  insert into public.types (user_id, name, description, is_default, created_at) values
    (target, 'Tasks',
     'Something you need to get done. May have a date and time, or sit unscheduled until you plan it.',
     true, now() + interval '1 ms'),
    (target, 'Habits',
     'A behavior you want to build or reduce, tracked over time.',
     true, now() + interval '2 ms'),
    (target, 'Events',
     'Something happening at a certain date or time that you attend or observe, such as a party, holiday, or show.',
     true, now() + interval '3 ms'),
    (target, 'Appointments',
     'A time commitment arranged with someone else, such as a doctor''s visit or a meeting.',
     true, now() + interval '4 ms');

  insert into public.priorities (user_id, name, position, is_none) values
    (target, 'High', 1, false), (target, 'Medium', 2, false),
    (target, 'Low', 3, false), (target, 'None', 4, true);

  insert into public.metrics (user_id, name, kind, rating_max, unit, icon, is_default, created_at) values
    (target, 'Mood', 'rating', 5, null, 'smile', true, now() + interval '1 ms'),
    (target, 'Hydration', 'rating', 8, null, 'glass-water', true, now() + interval '2 ms'),
    (target, 'Weight', 'number', null, 'kg', '', true, now() + interval '3 ms'),
    (target, 'Sleep', 'number', null, 'hours', '', true, now() + interval '4 ms');
$$;

create function public.seed_template_defaults_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.seed_template_defaults(new.user_id);
  return new;
end;
$$;

-- The profile is created together with the account
create trigger seed_template_defaults
after insert on public.profiles
for each row execute function public.seed_template_defaults_for_new_user();

-- An account made before this migration
select public.seed_template_defaults(user_id) from public.profiles;

revoke execute on function public.seed_template_defaults(uuid) from public, anon, authenticated;
revoke execute on function public.seed_template_defaults_for_new_user() from public, anon, authenticated;
