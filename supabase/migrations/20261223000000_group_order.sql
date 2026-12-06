-- The order the user wants groups of blocks shown in, such as categories: lists of ids
alter table public.settings
  add column group_order jsonb not null default '{}'
  check (jsonb_typeof(group_order) = 'object');
