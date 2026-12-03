import { describe, expect, it } from 'vitest'
import { addMinutes, join, minutesBetween, split } from './datetime'

describe('datetime', () => {
  it('adds minutes across midnight', () => {
    expect(addMinutes('2026-12-31T23:45', 30)).toBe('2027-01-01T00:15')
  })

  it('subtracts minutes', () => {
    expect(addMinutes('2026-12-06T00:10', -30)).toBe('2026-12-05T23:40')
  })

  it('measures the minutes between two values', () => {
    expect(minutesBetween('2026-12-06T09:00', '2026-12-06T10:30')).toBe(90)
  })

  it('splits and joins a date and time', () => {
    expect(split('2026-12-06T09:30')).toEqual({ date: '2026-12-06', time: '09:30' })
    expect(split('2026-12-06')).toEqual({ date: '2026-12-06', time: '' })
    expect(join('2026-12-06', '09:30:00')).toBe('2026-12-06T09:30')
    expect(join('2026-12-06', null)).toBe('2026-12-06')
    expect(join(null, '09:30:00')).toBe('')
  })
})
