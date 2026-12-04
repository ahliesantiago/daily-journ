-- Schedule templates: routines and bundles of blocks to put on a day,
-- grouped by focus or mood

create table public.focus_groups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 50),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index focus_groups_name_key on public.focus_groups (user_id, lower(name));

create table public.schedule_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 50),
  description text not null default '' check (char_length(description) <= 300),
  -- Deleting a group leaves its templates without one
  group_id uuid references public.focus_groups (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index schedule_templates_name_key on public.schedule_templates (user_id, lower(name));
create index schedule_templates_group_key on public.schedule_templates (group_id);

-- One entry of a template. Either an existing repeating block, so applying counts towards it,
-- or the details of a new block to create
create table public.schedule_template_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  template_id uuid not null references public.schedule_templates (id) on delete cascade,
  block_id uuid references public.blocks (id) on delete cascade,
  title text check (char_length(btrim(title)) between 1 and 200),
  type_id uuid references public.types (id) on delete restrict,
  priority_id uuid references public.priorities (id) on delete set null,
  description text not null default '' check (char_length(description) <= 2000),
  -- Checked against the lists when the template is applied
  tag_ids uuid[] not null default '{}',
  category_ids uuid[] not null default '{}',
  -- Empty puts the entry in "No Fixed Schedule"
  start_time time,
  duration_minutes integer check (duration_minutes between 5 and 1440),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint existing_or_new check (
    (block_id is not null and title is null and type_id is null)
    or (block_id is null and title is not null and type_id is not null)
  )
);

create index schedule_template_items_template_key on public.schedule_template_items (template_id);
create index schedule_template_items_block_key on public.schedule_template_items (block_id);
create index schedule_template_items_type_key on public.schedule_template_items (type_id);

do $$
declare
  t text;
begin
  foreach t in array array['focus_groups', 'schedule_templates', 'schedule_template_items'] loop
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

-- What a new account starts with. Run once, so anything the user removes stays removed
create function public.seed_focus_groups(target uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  -- Distinct creation times keep the list in this order
  insert into public.focus_groups (user_id, name, created_at) values
    (target, 'Creative', now() + interval '1 ms'),
    (target, 'Rest', now() + interval '2 ms'),
    (target, 'Work and study', now() + interval '3 ms'),
    (target, 'Workout', now() + interval '4 ms'),
    (target, 'Social', now() + interval '5 ms');
$$;

create function public.seed_focus_groups_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.seed_focus_groups(new.user_id);
  return new;
end;
$$;

create trigger seed_focus_groups
after insert on public.profiles
for each row execute function public.seed_focus_groups_for_new_user();

-- An account made before this migration
select public.seed_focus_groups(user_id) from public.profiles;

revoke execute on function public.seed_focus_groups(uuid) from public, anon, authenticated;
revoke execute on function public.seed_focus_groups_for_new_user()
  from public, anon, authenticated;
