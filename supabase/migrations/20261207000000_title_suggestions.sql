-- Block titles the user removed from the suggestions.
-- Suggestions come from the titles of past blocks. Removing one hides it here and
-- leaves the blocks alone

create table public.hidden_title_suggestions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- The title in lower case, without surrounding spaces
  title_key text not null check (char_length(title_key) between 1 and 200 and title_key = lower(btrim(title_key))),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, title_key)
);

create trigger set_timestamps
before insert or update on public.hidden_title_suggestions
for each row execute function public.set_timestamps();

alter table public.hidden_title_suggestions enable row level security;

create policy "Users manage their own hidden suggestions"
on public.hidden_title_suggestions
for all
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

revoke all on table public.hidden_title_suggestions from anon, authenticated;
grant select, insert, update, delete on table public.hidden_title_suggestions to authenticated;

alter publication supabase_realtime add table public.hidden_title_suggestions;
