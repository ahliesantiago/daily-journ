-- Every block has a category. New ones start in a default category, chosen by the user,
-- which is a new editable "Default" category in a near-white color until changed

alter domain public.template_color drop constraint template_color_check;
alter domain public.template_color add constraint template_color_check
check (value in ('red', 'orange', 'amber', 'green', 'teal', 'blue', 'violet', 'pink', 'gray', 'light'));

-- The category new blocks start in. While it is the default, it can't be deleted
alter table public.settings
  add column default_category_id uuid references public.categories (id);

-- Each account gets the Default category (or keeps one it already named so), and blocks
-- without a category are put in it
do $$
declare
  person record;
  fallback uuid;
begin
  for person in select id from auth.users loop
    select id into fallback from public.categories
    where user_id = person.id and lower(name) = 'default';
    if fallback is null then
      insert into public.categories (user_id, name, color)
      values (person.id, 'Default', 'light')
      returning id into fallback;
    end if;
    insert into public.settings (user_id, default_category_id)
    values (person.id, fallback)
    on conflict (user_id) do update set default_category_id = excluded.default_category_id;
    insert into public.block_categories (user_id, block_id, category_id)
    select person.id, block.id, fallback from public.blocks block
    where block.user_id = person.id
      and not exists (select 1 from public.block_categories link where link.block_id = block.id);
  end loop;
end;
$$;

-- Deleting a category moves the blocks it was the only one of into the default category
create or replace function public.keep_blocks_categorized()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  fallback uuid;
begin
  -- An account being deleted takes everything with it
  if not exists (select 1 from auth.users where id = old.user_id) then
    return old;
  end if;
  select default_category_id into fallback from public.settings where user_id = old.user_id;
  if fallback is null or fallback = old.id then
    return old;
  end if;
  insert into public.block_categories (user_id, block_id, category_id)
  select old.user_id, link.block_id, fallback from public.block_categories link
  where link.category_id = old.id
    and not exists (
      select 1 from public.block_categories other
      where other.block_id = link.block_id and other.category_id <> old.id
    )
  on conflict (block_id, category_id) do nothing;
  return old;
end;
$$;

revoke execute on function public.keep_blocks_categorized() from public, anon, authenticated;

create trigger keep_blocks_categorized
before delete on public.categories
for each row execute function public.keep_blocks_categorized();

-- New accounts start with the Default category as theirs
create or replace function public.seed_template_defaults(target uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.tags (user_id, name, color) values
    (target, 'hygiene', 'teal'), (target, 'skincare', 'pink'), (target, 'cardio', 'red'),
    (target, 'music', 'violet'), (target, 'planning', 'blue');

  -- Default comes first, and new blocks start in it
  insert into public.categories (user_id, name, color, created_at) values
    (target, 'Default', 'light', now() - interval '1 ms');
  insert into public.settings (user_id, default_category_id)
  select target, id from public.categories where user_id = target and name = 'Default'
  on conflict (user_id) do update set default_category_id = excluded.default_category_id;

  insert into public.categories (user_id, name, color) values
    (target, 'Work', 'blue'), (target, 'Learning', 'violet'), (target, 'Chores', 'amber'),
    (target, 'Health', 'green'), (target, 'Hobby', 'orange');

  -- Distinct creation times keep the list in this order
  insert into public.types (user_id, name, description, is_default, auto_completes, created_at) values
    (target, 'Tasks',
     'Something you need to get done. May have a date and time, or sit unscheduled until you plan it.',
     true, false, now() + interval '1 ms'),
    (target, 'Habits',
     'A behavior you want to build or reduce, tracked over time.',
     true, false, now() + interval '2 ms'),
    (target, 'Events',
     'Something happening at a certain date or time that you attend or observe, such as a party, holiday, or show.',
     true, true, now() + interval '3 ms'),
    (target, 'Appointments',
     'A time commitment arranged with someone else, such as a doctor''s visit or a meeting.',
     true, true, now() + interval '4 ms');

  insert into public.priorities (user_id, name, position, is_none) values
    (target, 'High', 1, false), (target, 'Medium', 2, false),
    (target, 'Low', 3, false), (target, 'None', 4, true);

  insert into public.metrics (user_id, name, kind, rating_max, unit, icon, is_default, created_at) values
    (target, 'Mood', 'rating', 5, null, 'smile', true, now() + interval '1 ms'),
    (target, 'Hydration', 'rating', 8, null, 'glass-water', true, now() + interval '2 ms'),
    (target, 'Weight', 'number', null, 'kg', 'scale', true, now() + interval '3 ms'),
    (target, 'Sleep', 'number', null, 'hours', 'moon', true, now() + interval '4 ms');
$$;
