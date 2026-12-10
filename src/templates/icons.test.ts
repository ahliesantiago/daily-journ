import { describe, expect, it } from 'vitest'
import { iconGroups, iconNames, iconOf, icons, searchIcons } from './icons'

describe('icons', () => {
  it('have names the database can keep, each in a group', () => {
    for (const name of iconNames) {
      expect(name.length).toBeLessThanOrEqual(30)
      expect(iconGroups).toContain(icons[name].group)
    }
  })

  it('keep the names metrics already use', () => {
    for (const name of ['smile', 'glass-water', 'scale', 'moon', 'footprints', 'zap']) {
      expect(iconOf(name)).toBeDefined()
    }
  })

  it('have nothing for no name or one this version doesn’t know', () => {
    expect(iconOf(null)).toBeUndefined()
    expect(iconOf('')).toBeUndefined()
    expect(iconOf('constructor')).toBeUndefined()
  })

  it('are found by label, group or other words, ignoring case', () => {
    expect(searchIcons('Coffee')).toContain('coffee')
    expect(searchIcons('pets')).toEqual(expect.arrayContaining(['dog', 'cat']))
    expect(searchIcons('sleep')).toEqual(expect.arrayContaining(['moon', 'bed']))
    expect(searchIcons('home trash')).toEqual(['trash-2'])
    expect(searchIcons('')).toHaveLength(iconNames.length)
  })
})
