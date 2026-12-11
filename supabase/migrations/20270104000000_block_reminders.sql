-- Reminders for blocks. The app plans the next two weeks of them as messages, and a tapped
-- reminder can complete its block or come back later

-- A timed block reminds the default time before it starts unless it has a time of its own,
-- or is turned off. A block without a time reminds only at a time of day it is given
alter table public.blocks
  add column reminder_off boolean not null default false,
  add column remind_before integer check (remind_before between 0 and 20160),
  add column remind_at time;

-- What a message reminds about, so planning again can replace it and its buttons can act
alter table public.push_messages
  add column kind text not null default 'test' check (kind in ('test', 'reminder')),
  add column block_id uuid references public.blocks (id) on delete cascade,
  -- Which day of a repeating block. Empty for one-time blocks
  add column occurs_on date,
  add column occurs_at time,
  -- Whether its Complete button can finish the block without asking anything
  add column can_complete boolean not null default false,
  -- A reminder put off by Snooze, which planning again keeps while its block is still open
  add column snoozed boolean not null default false,
  -- Lets the notification's buttons act once, without signing in
  add column token uuid not null unique default gen_random_uuid(),
  add column acted_at timestamptz,
  add constraint reminder_has_block check (kind <> 'reminder' or block_id is not null);

create index push_messages_block on public.push_messages (block_id);

-- Only reminders of the user's own blocks
drop policy "Add own messages" on public.push_messages;
create policy "Add own messages" on public.push_messages
  for insert to authenticated
  with check (
    user_id = (select auth.uid()) and sent_at is null and acted_at is null and not snoozed
    and (device_id is null or exists (
      select 1 from public.push_devices
      where id = device_id and user_id = (select auth.uid())
    ))
    and (block_id is null or exists (
      select 1 from public.blocks where id = block_id and user_id = (select auth.uid())
    ))
  );

-- Puts the planned reminders in place of the ones waiting. Due ones that haven't gone out yet
-- stay, and so do snoozed ones whose day is still open: `open` lists those days as
-- block id, day and time, joined by spaces
create or replace function public.replace_reminders(planned jsonb, open text[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  delete from public.push_messages
  where user_id = (select auth.uid()) and kind = 'reminder' and sent_at is null
    and (
      (not snoozed and send_at > now())
      or (snoozed and concat_ws(' ', block_id, occurs_on, occurs_at) <> all (open))
    );

  insert into public.push_messages (
    kind, block_id, occurs_on, occurs_at, title, body, url, send_at, can_complete
  )
  select 'reminder', item.block_id, item.occurs_on, item.occurs_at, item.title, item.body,
    item.url, item.send_at, item.can_complete
  from jsonb_to_recordset(planned) as item (
    block_id uuid, occurs_on date, occurs_at time, title text, body text, url text,
    send_at timestamptz, can_complete boolean
  )
  where item.send_at > now();
end;
$$;

revoke execute on function public.replace_reminders(jsonb, text[]) from public, anon;
grant execute on function public.replace_reminders(jsonb, text[]) to authenticated;

-- What a notification's button does: completes its block's day, or sends it again after the
-- snooze time. Each message's buttons work once. Only the push-action function calls it
create or replace function public.push_action(message_token uuid, action text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  message public.push_messages;
  minutes integer;
begin
  select * into message from public.push_messages
  where token = message_token and kind = 'reminder' and sent_at is not null and acted_at is null
  for update;
  if not found then
    return 'gone';
  end if;

  if action = 'complete' then
    if not message.can_complete then
      return 'gone';
    end if;
    update public.push_messages set acted_at = now() where id = message.id;
    if message.occurs_on is null then
      update public.blocks set status = 'completed'
      where id = message.block_id and status is null;
    else
      insert into public.occurrences (user_id, block_id, occurs_on, occurs_at, status)
      values (message.user_id, message.block_id, message.occurs_on, message.occurs_at, 'completed')
      on conflict (block_id, occurs_on, occurs_at) do update set status = 'completed';
    end if;
    -- Nothing more to remind about for that day
    delete from public.push_messages
    where block_id = message.block_id and sent_at is null
      and occurs_on is not distinct from message.occurs_on
      and occurs_at is not distinct from message.occurs_at;
    return 'completed';
  end if;

  if action = 'snooze' then
    update public.push_messages set acted_at = now() where id = message.id;
    select snooze_minutes into minutes from public.settings where user_id = message.user_id;
    insert into public.push_messages (
      user_id, device_id, kind, block_id, occurs_on, occurs_at, title, body, url, send_at,
      can_complete, snoozed
    )
    values (
      message.user_id, message.device_id, 'reminder', message.block_id, message.occurs_on,
      message.occurs_at, message.title, message.body, message.url,
      now() + make_interval(mins => coalesce(minutes, 10)), message.can_complete, true
    );
    return 'snoozed';
  end if;

  return 'gone';
end;
$$;

revoke execute on function public.push_action(uuid, text) from public, anon, authenticated;
grant execute on function public.push_action(uuid, text) to service_role;

-- Splitting a series and detaching a day keep the reminder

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
    rating_scale_id, counts_by, icon, reminder_off, remind_before, remind_at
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
    source.replaced_by, source.ask_rating, source.rating_scale_id, source.counts_by,
    source.icon, source.reminder_off, source.remind_before, source.remind_at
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
    rating_note, icon, reminder_off, remind_before, remind_at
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
    saved.rating, saved.rating_of, coalesce(saved.rating_note, ''),
    case when own ? 'icon' then own ->> 'icon' else source.icon end,
    source.reminder_off, source.remind_before, source.remind_at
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
