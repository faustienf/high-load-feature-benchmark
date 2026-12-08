import { itemAt } from '../../core/itemAt.ts'
import { paletteSlots } from './slots.ts'

const slotIndexes = paletteSlots.map((_, index) => index)

export function slotIndexOf(paletteSlot: number) {
  return paletteSlot % paletteSlots.length
}

export function isPaletteSlot(paletteSlot: number) {
  return paletteSlot >= 0 && paletteSlot < paletteSlots.length
}

function idHash(technology: string) {
  let hash = 0
  for (const character of technology) hash = (hash * 31 + (character.codePointAt(0) ?? 0)) >>> 0
  return hash
}

function freeSlotsOf(takenSlots: ReadonlySet<number>) {
  return slotIndexes.filter((index) => !takenSlots.has(index))
}

export function fallbackSlotOf(technology: string, takenSlots: ReadonlySet<number>) {
  const freeSlots = freeSlotsOf(takenSlots)
  const pool = freeSlots.length > 0 ? freeSlots : slotIndexes
  return itemAt(pool, idHash(technology) % pool.length)
}

export function firstFreeSlotOf(takenSlots: ReadonlySet<number>): number | null {
  return freeSlotsOf(takenSlots)[0] ?? null
}
