-- An optional icon for a schedule entry that creates a block, given to the blocks it creates.
-- An entry that adds to an existing block shows that block's icon instead

alter table public.schedule_template_items
  add column icon text check (char_length(icon) <= 30);
