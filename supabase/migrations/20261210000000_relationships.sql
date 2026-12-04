-- Sub-blocks (a block inside another) and links between related blocks

alter table public.blocks
  -- Deleting a parent leaves its sub-blocks as ordinary blocks
  add column parent_id uuid references public.blocks (id) on delete set null;

create index blocks_parent_key on public.blocks (parent_id);

-- Blocks nest at most 3 levels deep, and never inside themselves
create function public.check_block_parent()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  above integer := 0;
  below integer;
  ancestor uuid := new.parent_id;
begin
  while ancestor is not null loop
    if ancestor = new.id then
      raise exception 'A block cannot be inside itself';
    end if;
    -- Only the user's own blocks can be seen, so only they can be parents
    select parent_id into ancestor from public.blocks where id = ancestor;
    if not found then
      raise exception 'The parent block does not exist';
    end if;
    above := above + 1;
    exit when above > 3;
  end loop;

  with recursive tree (id, depth) as (
    select new.id, 0
    union all
    select b.id, tree.depth + 1 from public.blocks b join tree on b.parent_id = tree.id
    where tree.depth < 3
  )
  select max(depth) into below from tree;

  if above + 1 + below > 3 then
    raise exception 'Blocks nest at most 3 levels deep';
  end if;
  return new;
end;
$$;

create trigger check_parent
before insert or update of parent_id on public.blocks
for each row when (new.parent_id is not null)
execute function public.check_block_parent();

-- A two-way link. Each pair is saved once, smaller id first
create table public.block_relations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  block_a uuid not null references public.blocks (id) on delete cascade,
  block_b uuid not null references public.blocks (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (block_a, block_b),
  constraint pair_in_order check (block_a < block_b)
);

create index block_relations_b_key on public.block_relations (block_b);

create trigger set_timestamps
before insert or update on public.block_relations
for each row execute function public.set_timestamps();

alter table public.block_relations enable row level security;

create policy "Users manage their own relations"
on public.block_relations
for all
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

revoke all on table public.block_relations from anon, authenticated;
grant select, insert, update, delete on table public.block_relations to authenticated;

alter publication supabase_realtime add table public.block_relations;

-- Whether the Daily view starts with sub-blocks tucked into their parent
alter table public.settings
  add column subblocks_collapsed boolean not null default true;

-- Deletes a block together with everything inside it
create function public.delete_block_tree(target uuid)
returns void
language sql
security invoker
set search_path = ''
as $$
  with recursive tree (id) as (
    select target
    union
    select b.id from public.blocks b join tree on b.parent_id = tree.id
  )
  delete from public.blocks where id in (select id from tree);
$$;

revoke execute on function public.check_block_parent() from public, anon;
revoke execute on function public.delete_block_tree(uuid) from public, anon;
grant execute on function public.delete_block_tree(uuid) to authenticated;

-- A series split in two keeps its parent and its related blocks in both parts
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
  source public.blocks;
  series uuid := target;
begin
  select * into source from public.blocks
  where id = target and recurrence_kind = 'schedule'
  for update;
  if not found then
    raise exception 'This block does not repeat';
  end if;

  if from_day is not null and from_day > source.start_date then
    insert into public.blocks (
      title, type_id, description, priority_id, habit_direction, start_date, end_date,
      start_time, end_time, time_zone, pane_position, recurrence_kind, recurrence_rule,
      repeat_until, completion_kind, goal_amount, goal_unit, parent_id
    )
    values (
      source.title, source.type_id, source.description, source.priority_id,
      source.habit_direction, from_day, from_day + (source.end_date - source.start_date),
      source.start_time, source.end_time, source.time_zone, source.pane_position,
      source.recurrence_kind, source.recurrence_rule, source.repeat_until,
      source.completion_kind, source.goal_amount, source.goal_unit, source.parent_id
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
    update public.blocks set repeat_until = from_day - 1 where id = target;
  end if;

  -- The new time or position applies to every day of the series, moved ones included
  if change_time then
    update public.blocks
    set start_time = new_start,
        end_time = new_end,
        end_date = case when new_end is null then null else start_date + new_end_days end
    where id = series;
    update public.occurrences set start_time = null, duration_minutes = null
    where block_id = series;
  end if;
  if change_pane then
    update public.blocks set pane_position = new_pane where id = series;
    update public.occurrences set pane_position = null where block_id = series;
  end if;
end;
$$;
