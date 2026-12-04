-- Which day the calendar's weeks start on
alter table public.settings
  add column week_starts_on text not null default 'monday'
  check (week_starts_on in ('monday', 'sunday'));
