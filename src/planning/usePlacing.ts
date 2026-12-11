import { useState } from 'react'
import { blocks } from '@/data/blocks'
import { useChange } from '@/templates/helpers'
import {
  canMove,
  movedInstance,
  newInstance,
  placed,
  returning,
  ruleInstance,
  type Offer,
  type Target,
} from './plan'

const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

/** A block that is already on the day, waiting to hear what to do */
interface Question {
  offers: Offer[]
  target: Target
}

/** Puts blocks on a day. One that is already there asks first */
export function usePlacing(defaultDuration: number) {
  const [question, setQuestion] = useState<Question | null>(null)
  const [error, setError] = useState('')

  const add = useChange('blocks', async (offer: Offer, target: Target) => {
    const { block } = offer
    if (block.recurrence_kind !== 'none') {
      const { startTime, duration } = newInstance(block, target)
      return blocks.addInstance(block.id, target.day, startTime, duration)
    }
    // Sub-blocks that were postponed with it come back too
    const subBlocks = await blocks.listSubBlocks(target.day)
    await blocks.patch(block.id, placed(block, target, defaultDuration, timeZone()))
    for (const child of returning(block, subBlocks, target, defaultDuration, timeZone())) {
      await blocks.patch(child.id, child.changes)
    }
  })
  const move = useChange('blocks', async (offer: Offer, target: Target) => {
    const { slot, changes } = movedInstance(ruleInstance(offer)!, target)
    await blocks.saveOccurrence(offer.block.id, slot, changes)
  })

  /** Whether the change worked */
  async function attempt(change: () => Promise<unknown>) {
    setError('')
    try {
      await change()
      return true
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
      return false
    }
  }

  const addAll = (offers: Offer[], target: Target) =>
    attempt(async () => {
      for (const offer of offers) await add(offer, target)
    })

  /**
   * Puts blocks on the day, stopping to ask about ones already there. Says whether the ones
   * that didn't need asking were put there, or 'asked' when all of them did
   */
  async function place(offers: Offer[], target: Target): Promise<boolean | 'asked'> {
    const there = offers.filter((offer) => ruleInstance(offer))
    const free = offers.filter((offer) => !ruleInstance(offer))
    if (there.length) setQuestion({ offers: there, target })
    if (free.length) return addAll(free, target)
    return there.length ? 'asked' : true
  }

  const only = question?.offers.length === 1 ? question.offers[0] : undefined

  return {
    error,
    place,
    /** Props for the dialog that asks */
    dialog: {
      open: question !== null,
      titles: question?.offers.map((offer) => offer.block.title) ?? [],
      onMove:
        question && only && canMove(ruleInstance(only)!, question.target)
          ? () => {
              setQuestion(null)
              void attempt(() => move(only, question.target))
            }
          : undefined,
      onAdd: () => {
        if (!question) return
        setQuestion(null)
        void addAll(question.offers, question.target)
      },
      onCancel: () => setQuestion(null),
    },
  }
}
