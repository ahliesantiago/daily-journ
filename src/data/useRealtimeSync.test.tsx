import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { freshFor, gatherFor, useRealtimeSync } from './useRealtimeSync'

function setUp() {
  let onChange: (payload: { table: string }) => void = () => {}
  let onStatus: (status: string) => void = () => {}
  const channel = {
    on: vi.fn((_type: string, _filter: object, callback: typeof onChange) => {
      onChange = callback
      return channel
    }),
    subscribe: vi.fn((callback: typeof onStatus) => {
      onStatus = callback
      return channel
    }),
  }
  const supabase = { channel: vi.fn(() => channel), removeChannel: vi.fn() }

  const queryClient = new QueryClient()
  // Loaded a while before the app connected
  queryClient.setQueryData(['settings'], {}, { updatedAt: Date.now() - freshFor - 1 })
  queryClient.setQueryData(['other'], {})
  queryClient.setQueryData(['blocks'], {})

  const hook = renderHook(
    () => useRealtimeSync(supabase as unknown as Parameters<typeof useRealtimeSync>[0]),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      ),
    },
  )

  return {
    hook,
    supabase,
    channel,
    change: (table: string) => onChange({ table }),
    status: (value: string) => onStatus(value),
    isStale: (key: string) => queryClient.getQueryState([key])?.isInvalidated,
  }
}

describe('useRealtimeSync', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())
  const wait = () => vi.advanceTimersByTime(gatherFor)

  it('refetches only the table that changed', () => {
    const { change, isStale } = setUp()

    change('settings')
    wait()

    expect(isStale('settings')).toBe(true)
    expect(isStale('other')).toBe(false)
  })

  it('refetches blocks when their tags change', () => {
    const { change, isStale } = setUp()

    change('block_tags')
    wait()

    expect(isStale('blocks')).toBe(true)
    expect(isStale('other')).toBe(false)
  })

  it('gathers changes close together, and refetches each table once', () => {
    const { change, isStale } = setUp()
    const refetched = vi.spyOn(QueryClient.prototype, 'invalidateQueries')

    change('blocks')
    change('block_tags')
    change('block_tags')
    expect(isStale('blocks')).toBe(false)
    wait()

    expect(isStale('blocks')).toBe(true)
    expect(refetched.mock.calls.map(([filters]) => filters?.queryKey)).toEqual([
      ['blocks'],
      ['block_tags'],
    ])
    refetched.mockRestore()
  })

  it('on first connecting, refetches only what was loaded a while before', () => {
    const { status, isStale } = setUp()

    status('SUBSCRIBED')

    expect(isStale('settings')).toBe(true)
    expect(isStale('other')).toBe(false)
  })

  it('refetches everything after connecting again', () => {
    const { status, isStale } = setUp()

    status('SUBSCRIBED')
    status('CLOSED')
    status('SUBSCRIBED')

    expect(isStale('settings')).toBe(true)
    expect(isStale('other')).toBe(true)
  })

  it('disconnects when no longer used', () => {
    const { hook, supabase, channel } = setUp()

    hook.unmount()

    expect(supabase.removeChannel).toHaveBeenCalledWith(channel)
  })
})
