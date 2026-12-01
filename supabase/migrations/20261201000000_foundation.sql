-- Conventions for every table:
--   * id, user_id, created_at and updated_at columns
--   * row level security, so signed-in users reach only their own rows
--   * explicit grants, because new tables aren't exposed automatically
--   * added to the supabase_realtime publication, so changes sync between devices

create function public.set_timestamps()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.created_at = old.created_at;
  end if;
  new.updated_at = now();
  return new;
end;
$$;

-- One row per user. Columns for individual settings are added with their features
create table public.settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_timestamps
before insert or update on public.settings
for each row execute function public.set_timestamps();

alter table public.settings enable row level security;

create policy "Users manage their own settings"
on public.settings
for all
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

revoke all on table public.settings from anon, authenticated;
grant select, insert, update, delete on table public.settings to authenticated;

alter publication supabase_realtime add table public.settings;
