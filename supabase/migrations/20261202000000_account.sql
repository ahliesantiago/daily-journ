-- The app has one user. These rules hold even for requests that bypass the app

create function public.allow_only_one_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Makes simultaneous sign-ups wait for each other
  perform pg_advisory_xact_lock(hashtext('public.allow_only_one_user'));
  if exists (select 1 from auth.users) then
    raise exception 'This app already has a user';
  end if;
  return new;
end;
$$;

create trigger allow_only_one_user
before insert on auth.users
for each row execute function public.allow_only_one_user();

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_.-]{3,30}$'),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_timestamps
before insert or update on public.profiles
for each row execute function public.set_timestamps();

alter table public.profiles enable row level security;

create policy "Users manage their own profile"
on public.profiles
for all
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

revoke all on table public.profiles from anon, authenticated;
grant select, insert, update on table public.profiles to authenticated;
-- Used by the username-login function to find the account for a username
grant select on table public.profiles to service_role;

alter publication supabase_realtime add table public.profiles;

-- Saves the name and username entered on the setup screen
create function public.create_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.raw_user_meta_data ? 'username' and new.raw_user_meta_data ? 'name' then
    insert into public.profiles (user_id, username, name)
    values (
      new.id,
      new.raw_user_meta_data ->> 'username',
      new.raw_user_meta_data ->> 'name'
    );
  end if;
  return new;
end;
$$;

create trigger create_profile
after insert on auth.users
for each row execute function public.create_profile();

-- Tells the app whether to show the setup screen or the login screen
create function public.is_setup_complete()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from auth.users);
$$;

revoke execute on function public.allow_only_one_user() from public, anon, authenticated;
revoke execute on function public.create_profile() from public, anon, authenticated;
revoke execute on function public.is_setup_complete() from public;
grant execute on function public.is_setup_complete() to anon, authenticated;
