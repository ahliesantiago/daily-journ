import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { useRealtimeSync } from './useRealtimeSync'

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
  queryClient.setQueryData(['settings'], {})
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
  it('refetches only the table that changed', () => {
    const { change, isStale } = setUp()

    change('settings')

    expect(isStale('settings')).toBe(true)
    expect(isStale('other')).toBe(false)
  })

  it('refetches blocks when their tags change', () => {
    const { change, isStale } = setUp()

    change('block_tags')

    expect(isStale('blocks')).toBe(true)
    expect(isStale('other')).toBe(false)
  })

  it('refetches everything after connecting', () => {
    const { status, isStale } = setUp()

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
