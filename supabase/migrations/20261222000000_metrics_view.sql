-- How the Dashboard's metrics panel starts out
alter table public.settings
  add column metrics_view text not null default 'carousel'
  check (metrics_view in ('carousel', 'grid'));
