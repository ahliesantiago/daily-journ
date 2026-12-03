import { describe, expect, it } from 'vitest'
import { defaultDisplays, statusClass } from './statusStyles'

describe('statusClass', () => {
  it('hides a block that is set to be hidden', () => {
    expect(statusClass('hide', 'cancelled')).toBeNull()
  })

  it('keeps a block as it is', () => {
    expect(statusClass('keep', 'completed')).toBe('')
  })

  it('grays out, and also crosses out when asked', () => {
    expect(statusClass('gray_out', 'completed')).toContain('grayscale')
    expect(statusClass('gray_out', 'completed')).not.toContain('line-through')
    expect(statusClass('cross_out', 'skipped')).toContain('line-through')
    expect(statusClass('cross_out', 'skipped')).toContain('grayscale')
  })

  it('grays out cancelled blocks much more than completed ones', () => {
    expect(statusClass('gray_out', 'completed')).toContain('opacity-60')
    expect(statusClass('gray_out', 'cancelled')).toContain('opacity-30')
  })

  it('starts with completed grayed out, skipped crossed out, and cancelled grayed out', () => {
    expect(defaultDisplays).toEqual({
      completed: 'gray_out',
      skipped: 'cross_out',
      cancelled: 'gray_out',
    })
  })
})
