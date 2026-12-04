import { Minus, Plus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { Block } from '@/data/blocks'
import { cn } from '@/lib/utils'
import { describeAmount, overLimit, reached, type Tracking } from './habit'
import { useLogging } from './useProgress'

/** The count of a block on a day, with ways to add to it, take from it or set it */
export function Counter({
  block,
  day,
  tracking,
  amount,
  habitType,
}: {
  block: Block
  day: string
  tracking: Tracking
  /** What is recorded over the period the day is in */
  amount: number
  habitType: string | undefined
}) {
  const log = useLogging(habitType)
  const [typed, setTyped] = useState('')
  const [error, setError] = useState('')
  const over = overLimit(amount, tracking)

  async function record(change: { delta: number } | { amount: number }) {
    setError('')
    try {
      await log(block, day, change)
      setTyped('')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
    }
  }

  function set(event: FormEvent) {
    event.preventDefault()
    const value = Number(typed)
    if (typed.trim() === '' || !(value >= 0)) setError('Enter a number of 0 or more')
    else void record({ amount: value })
  }

  return (
    <div className="flex flex-col gap-1.5">
      <p
        className={cn(
          'text-sm',
          over && 'font-medium text-destructive',
          reached(amount, tracking) && 'font-medium text-primary',
        )}
      >
        {describeAmount(amount, tracking)}
        {over && ' · over the limit'}
        {reached(amount, tracking) && ' · reached'}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          aria-label={`Take 1 from “${block.title}”`}
          onClick={() => void record({ delta: -1 })}
        >
          <Minus aria-hidden />
        </Button>
        <Button
          type="button"
          size="sm"
          aria-label={`Add 1 to “${block.title}”`}
          onClick={() => void record({ delta: 1 })}
        >
          <Plus aria-hidden />1
        </Button>
        <form noValidate onSubmit={set} className="flex items-center gap-2">
          <Input
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            aria-label={`Amount for “${block.title}” on this day`}
            placeholder="Amount"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            className="h-8 w-24"
          />
          <Button type="submit" variant="outline" size="sm">
            Set
          </Button>
        </form>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
