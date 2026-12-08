import { describe, expect, it } from 'vitest'
import { formatValue } from './formatValue.ts'
import { formatGridCases } from './testing/goldenCases.ts'

describe('formatValue', () => {
  it.each(formatGridCases)('prints $key values like the original', ({ key, grid }) => {
    expect(grid.map(([value]) => [value, formatValue(value, key)])).toEqual(grid)
  })

  it('never rounds a share just below 100% up to 100%', () => {
    expect(formatValue(99.96, '%')).toBe('99.9%')
  })

  it('switches milliseconds to seconds from 1000 ms', () => {
    expect(formatValue(21_729, 'ms')).toBe('21.7 s')
  })
})
