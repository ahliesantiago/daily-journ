-- Categories whose blocks the calendar leaves out. Listed as hidden, so a new category shows
alter table public.settings
  add column hidden_category_ids uuid[] not null default '{}';
