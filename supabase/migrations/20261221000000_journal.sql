-- The journal: one entry a day, on a note of a chosen color

create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  entry_date date not null,
  title text not null default '' check (char_length(title) <= 200),
  body text not null default '' check (char_length(body) <= 20000),
  color text not null default 'yellow'
    check (color in ('yellow', 'pink', 'blue', 'green', 'violet', 'orange')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, entry_date),
  -- An entry with nothing written isn't kept
  check (btrim(title) <> '' or btrim(body) <> '')
);

create trigger set_timestamps
before insert or update on public.journal_entries
for each row execute function public.set_timestamps();

alter table public.journal_entries enable row level security;

create policy "Users manage their own journal"
on public.journal_entries
for all
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

revoke all on table public.journal_entries from anon, authenticated;
grant select, insert, update, delete on table public.journal_entries to authenticated;

alter publication supabase_realtime add table public.journal_entries;
