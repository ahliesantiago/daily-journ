import { useState } from 'react'
import { changesIn, type Edit } from '@/calendar/editDay'
import type { BlockInput } from '@/blocks/schemas'
import { blocks, type Block } from '@/data/blocks'
import { useChange } from '@/templates/helpers'
import { hasHistory, isReusable, moveStart, saveFromDate, saveHabit } from './versions'

/** How far changes reach: from which day, everything with null, or nothing */
interface ReachQuestion {
  kind: 'reach'
  title: string
  today: string
  /** Whether everything can be chosen. Not when a habit's past days would be rewritten */
  allowAll: boolean
  habit: boolean
  answer: (from: string | null | undefined) => void
}

/** What to do with saved days and amounts that fall before a later start */
interface StartQuestion {
  kind: 'start'
  title: string
  start: string
  count: number
  answer: (choice: 'keep' | 'remove' | undefined) => void
}

export type RepeatQuestion = ReachQuestion | StartQuestion

/**
 * Saving a repeating block edited as a whole, not from one of its days. Moving the start is
 * just that: the block begins on another day, and only asks about saved days it leaves
 * behind. Other changes ask how far they reach: from a day onward, or all of it. A habit with
 * no history yet saves at once, and a habit's time, schedule and goal can only change from a
 * day onward
 */
export function useRepeatSave(defaultDuration: number) {
  const habitChange = useChange('blocks', saveHabit)
  const otherChange = useChange('blocks', saveFromDate)
  const moveChange = useChange('blocks', moveStart)
  const [question, setQuestion] = useState<RepeatQuestion | null>(null)

  async function ask<Answer>(
    make: (answer: (value: Answer | undefined) => void) => RepeatQuestion,
  ) {
    const chosen = await new Promise<Answer | undefined>((answer) => setQuestion(make(answer)))
    setQuestion(null)
    // Keeps the form open, with what was typed
    if (chosen === undefined) throw new Error('Nothing was saved')
    return chosen
  }

  return {
    async save(block: Block, initial: BlockInput, values: BlockInput, today: string) {
      let current = block
      let before = initial
      if (changesIn({ before, after: values }).date) {
        const start = values.startDate ?? ''
        const later = start !== '' && (!block.start_date || start > block.start_date)
        const count = later ? await blocks.recordsBefore(block.id, start) : 0
        const remove =
          count > 0
            ? (await ask<'keep' | 'remove'>((answer) => ({
                kind: 'start',
                title: block.title,
                start,
                count,
                answer,
              }))) === 'remove'
            : false
        await moveChange(block, start, values.endDate ?? '', remove, today)
        // What is left to save is everything else
        current = await blocks.get(block.id, start || today)
        before = { ...initial, startDate: values.startDate, endDate: values.endDate }
      }

      const edit: Edit = { before, after: values }
      const changes = changesIn(edit)
      if (!changes.any) return
      const habit = isReusable(current)
      let from: string | null = null
      if (!habit || (await hasHistory(current, today))) {
        const rewrites =
          changes.time || changes.date || changes.repeat || changes.details.includes('completion')
        from = await ask<string | null>((answer) => ({
          kind: 'reach',
          title: current.title,
          today,
          allowAll: !habit || !rewrites,
          habit,
          answer: (value) => answer(value),
        }))
      }
      await (habit ? habitChange : otherChange)(current, edit, from, defaultDuration, today)
    },
    question,
  }
}
