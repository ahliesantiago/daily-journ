import { describe, expect, it } from 'vitest'
import type { TemplateLists } from '@/blocks/useTemplateLists'
import type { Block } from '@/data/blocks'
import { defaultSettings } from '@/data/settings'
import { blockLook } from './look'

const lists = (color: string) =>
  ({ categories: [{ id: 'c', name: 'C', color }] }) as unknown as TemplateLists
const block = { category_ids: ['c'] } as unknown as Block

describe('blockLook', () => {
  it('fades a finished colored block', () => {
    const look = blockLook(block, 'completed', lists('blue'), defaultSettings)
    expect(look).toContain('bg-blue-100')
    expect(look).toContain('opacity-60')
  })

  it.each(['light', 'gray'])('turns a finished %s block a muted gray', (color) => {
    const look = blockLook(block, 'completed', lists(color), defaultSettings)
    expect(look).toContain('border-dashed')
    expect(look).not.toContain('bg-white')
    expect(blockLook(block, null, lists(color), defaultSettings)).not.toContain('border-dashed')
  })

  it('leaves a white block as is when the setting keeps finished blocks as they are', () => {
    const settings = { ...defaultSettings, completedDisplay: 'keep' as const }
    expect(blockLook(block, 'completed', lists('light'), settings)).toContain('bg-white')
  })
})
