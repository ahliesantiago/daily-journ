-- Archived blocks are finished with: they leave the calendar, planning and the lists, but
-- keep their history. They can be restored or deleted from the Blocks page

alter table public.blocks add column archived_at timestamptz;

create index blocks_archived_idx on public.blocks (user_id) where archived_at is not null;

-- Archives, or restores, a block together with everything inside it and, for a habit, every
-- part of it. Restoring also brings back the blocks it sits inside, so it is not left in
-- a parent that is out of sight
create function public.archive_block_tree(target uuid, archive boolean default true)
returns void
language sql
security invoker
set search_path = ''
as $$
  with recursive root (id) as (
    select coalesce(
      (select habit_id from public.blocks where id = target),
      target
    )
  ),
  tree (id) as (
    select b.id from public.blocks b, root where b.id = root.id or b.habit_id = root.id
    union
    select b.id from public.blocks b join tree on b.parent_id = tree.id
  ),
  above (id) as (
    select target
    union
    select b.parent_id from public.blocks b join above on b.id = above.id
    where b.parent_id is not null
  )
  update public.blocks
  set archived_at = case when archive then now() else null end
  where id in (select id from tree)
    or (not archive and id in (select id from above));
$$;

revoke execute on function public.archive_block_tree(uuid, boolean) from public, anon;
grant execute on function public.archive_block_tree(uuid, boolean) to authenticated;
