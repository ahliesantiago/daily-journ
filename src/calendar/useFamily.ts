import { useQuery } from '@tanstack/react-query'
import { blocks, relations } from '@/data/blocks'

/** The sub-blocks around a day, the names of all blocks, and which blocks are related */
export function useFamily(day: string) {
  const subBlocks = useQuery({
    queryKey: ['blocks', 'sub', day],
    queryFn: () => blocks.listSubBlocks(day),
  })
  const directory = useQuery({ queryKey: ['blocks', 'directory'], queryFn: blocks.directory })
  const links = useQuery({ queryKey: ['block_relations'], queryFn: relations.list })

  return {
    subBlocks: subBlocks.data ?? [],
    directory: directory.data ?? [],
    relations: links.data ?? [],
  }
}
