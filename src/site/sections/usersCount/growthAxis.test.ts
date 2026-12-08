import { describe, expect, it } from 'vitest'
import { growthAxisOf, positionOn, tickLabelsOf } from './growthAxis.ts'

describe('growth axis', () => {
  it('starts at zero when every library grows', () => {
    const axis = growthAxisOf([0.1, 0.37, 0.72])
    expect(axis).toEqual({ min: 0, max: 0.8, ticks: [0, 0.4, 0.8] })
    expect(tickLabelsOf(axis, 'ms')).toEqual(['0', '+0.4', '+0.8 ms'])
  })

  it('centres zero when some libraries shrink and others grow', () => {
    const axis = growthAxisOf([-0.3, 0.12, 1.4])
    expect(axis).toEqual({ min: -2, max: 2, ticks: [-2, 0, 2] })
    expect(positionOn(axis, 0)).toBe(50)
    expect(tickLabelsOf(axis, 'MB')).toEqual(['-2', '0', '+2 MB'])
  })

  it('ends at zero when every library shrinks', () => {
    expect(growthAxisOf([-12.5, -3])).toEqual({ min: -20, max: 0, ticks: [-20, -10, 0] })
  })

  it('keeps a drawable axis without readings and clamps values outside it', () => {
    const axis = growthAxisOf([])
    expect(axis.max).toBeGreaterThan(axis.min)
    expect(positionOn(axis, 5)).toBe(100)
    expect(positionOn(axis, -5)).toBe(0)
  })
})
