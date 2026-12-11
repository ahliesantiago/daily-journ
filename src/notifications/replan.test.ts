import { beforeEach, describe, expect, it, vi } from 'vitest'
import { testSettings } from '@/test/mockData'
import { replanReminders } from './replan'

const mocks = vi.hoisted(() => ({
  any: vi.fn(),
  listForRange: vi.fn(),
  replace: vi.fn(),
}))

vi.mock('@/data/devices', () => ({ devices: { any: mocks.any } }))
vi.mock('@/data/blocks', () => ({ blocks: { listForRange: mocks.listForRange } }))
vi.mock('@/data/reminders', () => ({ reminders: { replace: mocks.replace } }))
vi.mock('@/data/settings', () => ({ getSettings: async () => testSettings }))

describe('replanReminders', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.listForRange.mockResolvedValue([])
    mocks.replace.mockResolvedValue(undefined)
  })

  it('plans nothing without a device to send to', async () => {
    mocks.any.mockResolvedValue(false)
    await replanReminders()

    expect(mocks.listForRange).not.toHaveBeenCalled()
    expect(mocks.replace).not.toHaveBeenCalled()
  })

  it('replaces the planned reminders, from yesterday to four weeks ahead', async () => {
    mocks.any.mockResolvedValue(true)
    await replanReminders()

    const [first, last] = mocks.listForRange.mock.calls[0]!
    expect(Math.round((Date.parse(last) - Date.parse(first)) / 86_400_000)).toBe(29)
    expect(mocks.replace).toHaveBeenCalledWith([], [])
  })
})
