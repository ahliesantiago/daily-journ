-- Types that complete by themselves once their schedule has passed, unless cancelled or
-- postponed. Events and Appointments do. Other types are marked completed by hand

alter table public.types add column auto_completes boolean not null default false;

update public.types set auto_completes = true
where is_default and name in ('Events', 'Appointments');

-- The default types keep how they complete
create or replace function public.keep_type_defaults()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.is_default is distinct from old.is_default
    or (old.is_default and new.name is distinct from old.name) then
    raise exception 'The default types cannot be renamed';
  end if;
  if new.auto_completes is distinct from old.auto_completes and old.is_default then
    raise exception 'The default types keep how they complete';
  end if;
  return new;
end;
$$;

-- New accounts start the same way
create or replace function public.seed_template_defaults(target uuid)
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
