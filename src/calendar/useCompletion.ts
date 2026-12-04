import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { childrenOf } from '@/blocks/family'
import { blocks, type Block } from '@/data/blocks'
import type { Placement } from './occurrences'
import { unfinishedWithin, type Target } from './subBlocks'
import { useBlockActions } from './useBlockActions'

/** What a check mark does. Completing a block with unfinished sub-blocks asks about them */
export function useCompletion(defaultDuration: number) {
  const actions = useBlockActions()
  const directory = useQuery({ queryKey: ['blocks', 'directory'], queryFn: blocks.directory })
  const [asking, setAsking] = useState<{ target: Target; others: Target[] } | null>(null)
  const [error, setError] = useState('')

  async function attempt(change: () => Promise<unknown>) {
    setError('')
    try {
      await change()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
    }
  }

  return {
    error,
    toggle: (block: Block, placement: Placement | undefined, day: string, done: boolean) =>
      attempt(async () => {
        const slot = placement?.slot ?? null
        if (!done && childrenOf(directory.data ?? [], block.id).length > 0) {
          const subBlocks = await blocks.listSubBlocks(day)
          const others = unfinishedWithin(subBlocks, block.id, day, defaultDuration)
          if (others.length > 0) return setAsking({ target: { block, slot }, others })
        }
        await actions.setStatus(block, slot, done ? null : 'completed')
      }),
    /** Props for the dialog that asks */
    dialog: {
      open: asking !== null,
      title: asking?.target.block.title ?? '',
      onCancel: () => setAsking(null),
      onChoose: (withSubBlocks: boolean) => {
        if (!asking) return
        const { target, others } = asking
        setAsking(null)
        void attempt(() => actions.completeAll(withSubBlocks ? [target, ...others] : [target]))
      },
    },
  }
}
