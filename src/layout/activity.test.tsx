import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { activity, countedFetch } from '@/data/activity'
import { EditorForm } from '@/templates/fields'
import { ActivityBar } from './ActivityBar'

describe('Showing that the app is busy', () => {
  let answer: (value: Response) => void

  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>((resolve) => (answer = resolve))),
    )
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('counts requests until they are answered', async () => {
    const request = countedFetch('https://example.test')
    expect(activity.count()).toBe(1)
    answer(new Response('{}'))
    await request
    expect(activity.count()).toBe(0)
  })

  it('shows the bar only once a request has taken a moment, and hides it after', async () => {
    render(<ActivityBar />)
    const bar = screen.getByRole('progressbar', { hidden: true })
    expect(bar).toHaveAttribute('aria-hidden', 'true')

    let request: Promise<Response>
    act(() => void (request = countedFetch('https://example.test')))
    // A quick answer never shows it
    act(() => vi.advanceTimersByTime(200))
    expect(bar).toHaveAttribute('aria-hidden', 'true')
    act(() => vi.advanceTimersByTime(100))
    expect(bar).toHaveAttribute('aria-hidden', 'false')

    await act(async () => {
      answer(new Response('{}'))
      await request
    })
    act(() => vi.advanceTimersByTime(250))
    expect(bar).toHaveAttribute('aria-hidden', 'true')
  })

  it('says a form is saving, and takes no second press meanwhile', async () => {
    let finish = () => {}
    const save = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
    render(
      <EditorForm submitLabel="Save" onSubmit={save}>
        <span />
      </EditorForm>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    const button = screen.getByRole('button', { name: 'Saving…' })
    expect(button).toBeDisabled()
    fireEvent.click(button)
    expect(save).toHaveBeenCalledTimes(1)

    await act(async () => finish())
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
  })
})
