import { itemAt } from './itemAt.ts'

export const boardSeed = 20261127
export const appSeed = 20261129

const linearCongruential = { multiplier: 1664525, increment: 1013904223 } as const
const discardedDraws = 3

export type Random = {
  pick: <Item>(items: readonly Item[]) => Item
  int: (min: number, max: number) => number
  fraction: () => number
}

function nextUint32(current: number) {
  const { multiplier, increment } = linearCongruential
  return (Math.imul(current, multiplier) + increment) >>> 0
}

export function createRandom(seed: number): Random {
  let lcgState = seed >>> 0

  function fraction() {
    lcgState = nextUint32(lcgState)
    return lcgState / 2 ** 32
  }

  for (let draw = 0; draw < discardedDraws; draw += 1) fraction()

  return {
    fraction,
    int: (min, max) => min + Math.floor(fraction() * (max - min + 1)),
    pick: (items) => itemAt(items, Math.floor(fraction() * items.length)),
  }
}
