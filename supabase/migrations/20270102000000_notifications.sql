-- Notifications: the devices that receive them, the messages waiting to go out,
-- and a job that sends them each minute

alter table public.settings
  -- How long before a timed block starts its reminder comes. 0 is at the start
  add column reminder_minutes integer not null default 10
    check (reminder_minutes between 0 and 1440),
  add column snooze_minutes integer not null default 10
    check (snooze_minutes between 1 and 240);

-- A browser or installed app that has turned notifications on. The keys come from its push service
create table public.push_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint text not null unique check (char_length(endpoint) <= 2000),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  -- Names the device, such as "Chrome on Android"
  label text not null default '' check (char_length(label) <= 100),
  created_at timestamptz not null default now()
);

-- A notification to send at a time. Sent ones are kept for a while, then cleared
create table public.push_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Only this device, or all of the user's devices when null
  device_id uuid references public.push_devices (id) on delete cascade,
  title text not null check (btrim(title) <> '' and char_length(title) <= 200),
  body text not null default '' check (char_length(body) <= 1000),
  -- Where tapping it opens: a path within the app
  url text not null default '/' check (url like '/%' and char_length(url) <= 500),
  send_at timestamptz not null default now(),
  sent_at timestamptz,
  created_at timestamptz not null default now()
);

create index push_messages_due on public.push_messages (send_at) where sent_at is null;
create index push_devices_user on public.push_devices (user_id);
create index push_messages_user on public.push_messages (user_id);

alter table public.push_devices enable row level security;
alter table public.push_messages enable row level security;

create policy "Own devices" on public.push_devices
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Only the sending function marks a message sent
create policy "Read own messages" on public.push_messages
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Add own messages" on public.push_messages
  for insert to authenticated
  with check (
    user_id = (select auth.uid()) and sent_at is null
    and (device_id is null or exists (
      select 1 from public.push_devices
      where id = device_id and user_id = (select auth.uid())
    ))
  );
create policy "Remove own messages" on public.push_messages
  for delete to authenticated using (user_id = (select auth.uid()));

revoke all on table public.push_devices, public.push_messages from anon, authenticated;
grant select, insert, update, delete on table public.push_devices to authenticated;
grant select, insert, delete on table public.push_messages to authenticated;

-- Each minute, asks the send-push function to send what is due.
-- It needs two secrets in the Vault: project_url (the project's address) and
-- push_cron_secret (the same value as the function's PUSH_CRON_SECRET). Without them it does nothing

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

create or replace function public.send_due_pushes()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  project_url text;
  secret text;
begin
  -- Sent messages older than a week are no longer needed
  delete from public.push_messages where sent_at < now() - interval '7 days';

  if not exists (
    select 1 from public.push_messages where sent_at is null and send_at <= now()
  ) then
    return;
  end if;
  select decrypted_secret into project_url
  from vault.decrypted_secrets where name = 'project_url';
  select decrypted_secret into secret
  from vault.decrypted_secrets where name = 'push_cron_secret';
  if project_url is null or secret is null then
    return;
  end if;

  perform net.http_post(
    url := rtrim(project_url, '/') || '/functions/v1/send-push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', secret),
    body := '{}'::jsonb
  );
end;
$$;

revoke execute on function public.send_due_pushes() from public, anon, authenticated;

select cron.schedule('send-due-pushes', '* * * * *', 'select public.send_due_pushes()');
