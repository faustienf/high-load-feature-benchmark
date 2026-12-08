import { describe, expect, it } from 'vitest'
import {
  countRequestDonesByFeature,
  createSideEffects,
  expectSideEffectRuns,
  listSideEffectMismatches,
  sumExpectedRuns,
} from './sideEffects.ts'
import type { BenchEvent } from './types.ts'

function idRangeOf(scale: number, kind: string) {
  const ids = createSideEffects(scale, 150 * scale)
    .filter((sideEffect) => sideEffect.kind === kind)
    .map(({ id }) => id)
  return [Math.min(...ids), Math.max(...ids)]
}

describe('createSideEffects', () => {
  it('lays out the kinds in blocks', () => {
    expect(idRangeOf(1, 'before')).toEqual([0, 7])
    expect(idRangeOf(1, 'after')).toEqual([8, 41])
    expect(idRangeOf(1, 'onSelectorChange')).toEqual([42, 50])
    expect(idRangeOf(1, 'onTransition')).toEqual([51, 67])
    expect(idRangeOf(1, 'async')).toEqual([68, 69])
    expect(idRangeOf(2, 'async')).toEqual([136, 139])
  })

  it.each([1, 2, 3, 4])('puts every side effect on its own feature at scale %i', (scale) => {
    const sideEffects = createSideEffects(scale, 150 * scale)
    const features = new Set(sideEffects.map(({ featureId }) => featureId))
    expect(sideEffects).toHaveLength(70 * scale)
    expect(features.size).toBe(sideEffects.length)
    expect(sideEffects[3]).toEqual({ id: 3, kind: 'before', featureId: 21 })
  })
})

describe('expected side-effect runs', () => {
  const sideEffects = createSideEffects(1, 150)
  const delivered: BenchEvent[] = [
    { type: 'requestStart', id: 7 },
    { type: 'requestDone', id: 7, data: 1 },
    { type: 'requestDone', id: 7, data: 2 },
    { type: 'requestDone', id: 14, data: 1 },
    { type: 'requestDone', id: 2, data: 1 },
    { type: 'unread', delta: 1 },
  ]

  it('counts request completions per feature', () => {
    expect(countRequestDonesByFeature(delivered)).toEqual(
      new Map([
        [7, 2],
        [14, 1],
        [2, 1],
      ]),
    )
  })

  it('expects one run per completed request of the side effect feature', () => {
    const expectations = expectSideEffectRuns(sideEffects, delivered)
    expect(expectations[1]).toEqual({ sideEffect: sideEffects[1], runs: 2 })
    expect(expectations[2]?.runs).toBe(1)
    expect(sumExpectedRuns(expectations)).toBe(3)
  })

  it('lists side effects that ran a different number of times', () => {
    const expectations = expectSideEffectRuns(sideEffects, delivered)
    const runs = new Map([
      [1, 2],
      [2, 1],
      [5, 1],
    ])
    expect(listSideEffectMismatches(expectations, (id) => runs.get(id) ?? 0)).toEqual([
      'side effect 5 of feature 35 (before): expected 0 runs, got 1',
    ])
  })
})
