-- What the Eisenhower matrix counts as important and urgent
alter table public.settings
  -- Priorities that count as important. Empty means the first two, by their order
  add column matrix_important_priorities uuid[],
  -- A block dated within this many days, or earlier, counts as urgent
  add column matrix_urgent_days smallint not null default 2
    check (matrix_urgent_days between 0 and 60);
