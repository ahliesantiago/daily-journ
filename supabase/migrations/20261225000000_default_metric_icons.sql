-- Every default metric has an icon
-- New accounts start with them, and existing ones get them where none was chosen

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
    (target, 'Weight', 'number', null, 'kg', 'scale', true, now() + interval '3 ms'),
    (target, 'Sleep', 'number', null, 'hours', 'moon', true, now() + interval '4 ms');
$$;

update public.metrics set icon = 'scale'
where is_default and name = 'Weight' and coalesce(icon, '') = '';

update public.metrics set icon = 'moon'
where is_default and name = 'Sleep' and coalesce(icon, '') = '';
