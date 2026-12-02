-- Blocks: tasks, habits, events and appointments.
-- A block holds its own date, time and status. Recurring blocks get a separate
-- occurrences table when recurrence is built

create table public.blocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  -- A type that blocks use can't be deleted
  type_id uuid not null references public.types (id) on delete restrict,
  description text not null default '' check (char_length(description) <= 2000),
  priority_id uuid references public.priorities (id) on delete set null,
  -- Only for habits: positive builds a habit, negative kicks one
  habit_direction text check (habit_direction in ('positive', 'negative')),
  -- Dates are plain dates. Times are local to the time zone saved with them
  start_date date,
  end_date date,
  start_time time,
  end_time time,
  time_zone text check (char_length(time_zone) <= 64),
  -- Empty until the user completes, skips or cancels the block
  status text check (status in ('completed', 'skipped', 'cancelled')),
  -- Where the block sits horizontally on calendar views. Set by the user
  pane_position integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint end_date_needs_start_date check (end_date is null or start_date is not null),
  constraint end_date_not_before_start check (end_date is null or end_date >= start_date),
  constraint end_time_needs_start_time check (end_time is null or start_time is not null),
  constraint time_zone_goes_with_start_time check ((start_time is null) = (time_zone is null)),
  -- Within one day, a block ends after it starts
  constraint end_after_start check (
    end_time is null or end_time > start_time or coalesce(end_date > start_date, false)
  )
);

create table public.block_tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  block_id uuid not null references public.blocks (id) on delete cascade,
  tag_id uuid not null references public.tags (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (block_id, tag_id)
);

create table public.block_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  block_id uuid not null references public.blocks (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (block_id, category_id)
);

create index blocks_latest_key on public.blocks (user_id, created_at desc);
create index blocks_type_key on public.blocks (type_id);
create index block_tags_tag_key on public.block_tags (tag_id);
create index block_categories_category_key on public.block_categories (category_id);

do $$
declare
  t text;
begin
  foreach t in array array['blocks', 'block_tags', 'block_categories'] loop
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
