import { describe, expect, it } from 'vitest'
import { addDays, addMonths, daysFrom, isDay, monthGrid, startOfWeek } from './dates'

describe('dates', () => {
  it('moves across months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-15')
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28')
    expect(addMonths('2027-03-31', -1)).toBe('2027-02-28')
  })

  it('knows a day from something else', () => {
    expect(isDay('2026-12-07')).toBe(true)
    expect(isDay('2026-13-01')).toBe(false)
    expect(isDay('today')).toBe(false)
  })

  it('finds the start of a week', () => {
    // 6 December 2026 is a Sunday
    expect(startOfWeek('2026-12-06', 'monday')).toBe('2026-11-30')
    expect(startOfWeek('2026-12-06', 'sunday')).toBe('2026-12-06')
    expect(startOfWeek('2026-12-09', 'monday')).toBe('2026-12-07')
  })

  it('covers a month with whole weeks', () => {
    const monday = monthGrid('2026-12-15', 'monday')
    expect(monday[0]).toBe('2026-11-30')
    expect(monday.at(-1)).toBe('2027-01-03')
    expect(monday).toHaveLength(35)

    const sunday = monthGrid('2026-12-15', 'sunday')
    expect(sunday[0]).toBe('2026-11-29')
    expect(sunday.at(-1)).toBe('2027-01-02')

    // February 2027 starts on a Monday and is exactly four weeks
    expect(monthGrid('2027-02-10', 'monday')).toHaveLength(28)
  })

  it('lists days in a row', () => {
    expect(daysFrom('2026-12-30', 3)).toEqual(['2026-12-30', '2026-12-31', '2027-01-01'])
  })
})
