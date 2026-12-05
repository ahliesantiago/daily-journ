import { useState } from 'react'
import { changesIn, type Edit } from '@/calendar/editDay'
import type { BlockInput } from '@/blocks/schemas'
import type { Block } from '@/data/blocks'
import { useChange } from '@/templates/helpers'
import { hasHistory, saveHabit } from './versions'

/** A question waiting for an answer: from which day, everything with null, or nothing */
interface Question {
  title: string
  today: string
  /** Whether everything can be chosen. Not when past days would be rewritten */
  allowAll: boolean
  answer: (from: string | null | undefined) => void
}

/** Saving a habit edited as a whole. One with history asks how far the changes reach */
export function useHabitSave(defaultDuration: number) {
  const change = useChange('blocks', saveHabit)
  const [question, setQuestion] = useState<Question | null>(null)

  return {
    async save(block: Block, initial: BlockInput, values: BlockInput, today: string) {
      const edit: Edit = { before: initial, after: values }
      const changes = changesIn(edit)
      if (!changes.any) return
      let from: string | null = null
      if (await hasHistory(block, today)) {
        const rewrites =
          changes.time || changes.date || changes.repeat || changes.details.includes('completion')
        const chosen = await new Promise<string | null | undefined>((answer) =>
          setQuestion({ title: block.title, today, allowAll: !rewrites, answer }),
        )
        setQuestion(null)
        // Keeps the form open, with what was typed
        if (chosen === undefined) throw new Error('Nothing was saved')
        from = chosen
      }
      await change(block, edit, from, defaultDuration, today)
    },
    question,
  }
}
