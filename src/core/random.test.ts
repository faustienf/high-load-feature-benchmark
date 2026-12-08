import { describe, expect, it } from 'vitest'
import { appSeed, boardSeed, createRandom } from './random.ts'

function referenceFractions(seed: number, count: number) {
  const modulus = 2n ** 32n
  let lcgState = BigInt(seed >>> 0)
  const fractions: number[] = []
  for (let draw = 0; draw < count + 3; draw += 1) {
    lcgState = (lcgState * 1664525n + 1013904223n) % modulus
    if (draw >= 3) fractions.push(Number(lcgState) / 2 ** 32)
  }
  return fractions
}

function drawFractions(seed: number, count: number) {
  const random = createRandom(seed)
  return Array.from({ length: count }, () => random.fraction())
}

describe('createRandom', () => {
  it.each([boardSeed, appSeed, 0, 2 ** 32 - 1])(
    'follows the 32-bit LCG after three discarded draws for seed %i',
    (seed) => {
      expect(drawFractions(seed, 2000)).toEqual(referenceFractions(seed, 2000))
    },
  )

  it('keeps the board and app streams independent', () => {
    expect(drawFractions(boardSeed, 10)).not.toEqual(drawFractions(appSeed, 10))
  })

  it('draws integers inclusive of both bounds', () => {
    const random = createRandom(boardSeed)
    const draws = new Set(Array.from({ length: 1000 }, () => random.int(2, 3)))
    expect([...draws].sort()).toEqual([2, 3])
  })

  it('picks items by one fraction draw', () => {
    const picker = createRandom(appSeed)
    const reference = createRandom(appSeed)
    const items = ['a', 'b', 'c', 'd', 'e']
    const picks = Array.from({ length: 50 }, () => picker.pick(items))
    const expected = Array.from(
      { length: 50 },
      () => items[Math.floor(reference.fraction() * items.length)],
    )
    expect(picks).toEqual(expected)
  })

  it('refuses to pick from an empty list', () => {
    expect(() => createRandom(boardSeed).pick([])).toThrow(RangeError)
  })
})
