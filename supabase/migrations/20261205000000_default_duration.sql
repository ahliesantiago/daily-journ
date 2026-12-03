-- How long a new block lasts when only its start is set
alter table public.settings
  add column default_duration_minutes integer not null default 30
  check (default_duration_minutes between 5 and 1440);
