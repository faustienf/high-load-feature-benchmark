import { describe, expect, it } from 'vitest'
import { spreadOf } from './spread.ts'
import { analysisGolden } from './testing/goldenCases.ts'

describe('spreadOf', () => {
  it('gives the same median, min and max as the original for every grid list', () => {
    const grid = analysisGolden.spreadGrid
    expect(grid.map(([values]) => [values, spreadOf(values)])).toEqual(grid)
  })

  it('averages the two middle values of an even list in the original float order', () => {
    expect(spreadOf([0.08, 0.01])?.median).toBe(0.045)
  })

  it('has no spread without a finite value', () => {
    expect(spreadOf([])).toBeNull()
  })
})
