import { useState } from 'react'
import { changesIn, type Edit } from '@/calendar/editDay'
import type { BlockInput } from '@/blocks/schemas'
import type { Block } from '@/data/blocks'
import { useChange } from '@/templates/helpers'
import { hasHistory, isReusable, saveFromDate, saveHabit } from './versions'

/** A question waiting for an answer: from which day, everything with null, or nothing */
interface Question {
  title: string
  today: string
  /** Whether everything can be chosen. Not when a habit's past days would be rewritten */
  allowAll: boolean
  habit: boolean
  answer: (from: string | null | undefined) => void
}

/**
 * Saving a repeating block edited as a whole, not from one of its days. It asks how far the
 * changes reach: from a day onward, or all of it. A habit with no history yet saves at once,
 * and a habit's time, schedule and goal can only change from a day onward
 */
export function useRepeatSave(defaultDuration: number) {
  const habitChange = useChange('blocks', saveHabit)
  const otherChange = useChange('blocks', saveFromDate)
  const [question, setQuestion] = useState<Question | null>(null)

  return {
    async save(block: Block, initial: BlockInput, values: BlockInput, today: string) {
      const edit: Edit = { before: initial, after: values }
      const changes = changesIn(edit)
      if (!changes.any) return
      const habit = isReusable(block)
      let from: string | null = null
      if (!habit || (await hasHistory(block, today))) {
        const rewrites =
          changes.time || changes.date || changes.repeat || changes.details.includes('completion')
        const chosen = await new Promise<string | null | undefined>((answer) =>
          setQuestion({ title: block.title, today, allowAll: !habit || !rewrites, habit, answer }),
        )
        setQuestion(null)
        // Keeps the form open, with what was typed
        if (chosen === undefined) throw new Error('Nothing was saved')
        from = chosen
      }
      await (habit ? habitChange : otherChange)(block, edit, from, defaultDuration, today)
    },
    question,
  }
}
