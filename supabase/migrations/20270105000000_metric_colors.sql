-- A metric can have a color from the palette of tags and categories. Empty means none
alter table public.metrics add column color public.template_color;
