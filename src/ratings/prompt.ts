import { useSyncExternalStore } from 'react'
import type { Block, Slot } from '@/data/blocks'

/** The block just completed that asks how it went, if one does */
export interface Asked {
  block: Block
  slot: Slot | null
}

let asked: Asked | null = null
const listeners = new Set<() => void>()

function set(next: Asked | null) {
  asked = next
  listeners.forEach((listener) => listener())
}

/** Asks for a rating after a block is completed, when the block is set to */
export function offerRating(block: Block, slot: Slot | null) {
  // Blocks of a type that completes by itself never ask
  if (block.ask_rating && !block.auto_completes) set({ block, slot })
}

export const closeRating = () => set(null)

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export const useAsked = () => useSyncExternalStore(subscribe, () => asked)
