import { describe, expect, it } from 'vitest'
import {
  computeAppComponentView,
  getAppComponentReads,
  getAppSize,
  getFeatureBucket,
} from './appLoad.ts'
import type { Feature } from './types.ts'

describe('getAppSize', () => {
  it.each([1, 2, 3, 4])('grows the app linearly at scale %i', (scale) => {
    expect(getAppSize(scale)).toEqual({
      features: 150 * scale,
      components: 1300 * scale,
      subscriptions: 6500 * scale,
      sideEffects: 70 * scale,
    })
  })
})

describe('app components', () => {
  it('read five consecutive features, wrapping around', () => {
    expect(getAppComponentReads(0, 150)).toEqual({
      bucketA: 0,
      statusB: 1,
      dataC: 2,
      bucketD: 3,
      statusE: 4,
    })
    expect(getAppComponentReads(31, 150)).toEqual({
      bucketA: 5,
      statusB: 6,
      dataC: 7,
      bucketD: 8,
      statusE: 9,
    })
  })

  it('read each feature the same way for every component', () => {
    const readKinds = new Map<number, Set<string>>()
    for (let component = 0; component < 1300; component += 1) {
      for (const [slot, featureId] of Object.entries(getAppComponentReads(component, 150))) {
        const kind = slot.replace(/[A-E]$/, '')
        readKinds.set(featureId, (readKinds.get(featureId) ?? new Set()).add(kind))
      }
    }
    expect([...readKinds.values()].every((kinds) => kinds.size === 1)).toBe(true)
  })

  it('bucket counters by tens', () => {
    expect([0, 9, 10, 99, 100].map(getFeatureBucket)).toEqual([0, 0, 1, 9, 10])
  })

  it('compute the view from the features they read', () => {
    const features: Feature[] = Array.from({ length: 10 }, (_, id) => ({
      id,
      counter: id * 7,
      status: id % 2 === 0 ? 'ready' : 'loading',
      data: id * 100,
    }))
    expect(computeAppComponentView(1, features)).toEqual({
      id: 1,
      bucketA: 3,
      statusB: 'ready',
      dataC: 700,
      bucketD: 5,
      statusE: 'loading',
    })
  })
})
