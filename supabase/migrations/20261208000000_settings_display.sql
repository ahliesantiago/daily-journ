-- The theme color, and how completed, skipped and cancelled blocks look on the calendar.
-- The display choices are: hide, gray_out, cross_out (crossed out and grayed out) or keep

alter table public.settings
  add column theme_color text not null default 'blue'
    check (theme_color in ('blue', 'teal', 'violet', 'rose', 'amber', 'green')),
  add column completed_display text not null default 'gray_out'
    check (completed_display in ('hide', 'gray_out', 'cross_out', 'keep')),
  add column skipped_display text not null default 'cross_out'
    check (skipped_display in ('hide', 'gray_out', 'cross_out', 'keep')),
  add column cancelled_display text not null default 'gray_out'
    check (cancelled_display in ('hide', 'gray_out', 'cross_out', 'keep'));
