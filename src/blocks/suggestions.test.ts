import { describe, expect, it } from 'vitest'
import { suggestTitles, titleKey } from './suggestions'

const history = ['Water plants', 'Walk the dog', 'water plants', 'Pay water bill', 'Gym']

describe('suggestTitles', () => {
  it('matches anywhere in a title, ignoring capitals', () => {
    expect(suggestTitles(history, [], 'WATER')).toEqual(['Water plants', 'Pay water bill'])
  })

  it('puts titles that start with the text first, then the most used', () => {
    expect(
      suggestTitles(['Buy water', 'Water plants', 'Buy water', 'Water bill'], [], 'wa'),
    ).toEqual(['Water plants', 'Water bill', 'Buy water'])
    expect(suggestTitles(['Run', 'Rest', 'Rest'], [], 'r')).toEqual(['Rest', 'Run'])
  })

  it('lists each title once, with the capitals of the newest', () => {
    expect(suggestTitles(['water plants', 'Water plants'], [], 'plants')).toEqual(['water plants'])
  })

  it('leaves out removed titles and the text already typed', () => {
    expect(suggestTitles(history, ['water plants'], 'wa')).toEqual([
      'Walk the dog',
      'Pay water bill',
    ])
    expect(suggestTitles(history, [], '  gym ')).toEqual([])
  })

  it('suggests the most used titles for nothing typed, up to a limit', () => {
    expect(suggestTitles(history, [], '', 2)).toEqual(['Water plants', 'Walk the dog'])
  })

  it('writes keys without capitals or surrounding spaces', () => {
    expect(titleKey('  Water Plants ')).toBe('water plants')
  })
})
