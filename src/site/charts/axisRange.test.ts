import { describe, expect, it } from 'vitest'
import { buildPalette } from '../palette/palette.ts'
import {
  axisRangeOf,
  decadesBetween,
  fittedLinearRange,
  linearAxisRange,
  logAxisRange,
  niceCeiling,
  oneTwoFiveBetween,
  rangeExtrasOf,
} from './axisRange.ts'
import type { ChartSeries } from './chartTypes.ts'

const palette = buildPalette(['a', 'b'])

function seriesOf(technology: string, points: ChartSeries['points']): ChartSeries {
  return { style: palette.of(technology), points }
}

describe('1-2-5 steps', () => {
  it('lists the steps inside a range, ends included', () => {
    expect(oneTwoFiveBetween(0.4, 6)).toEqual([0.5, 1, 2, 5])
    expect(oneTwoFiveBetween(1, 1000)).toEqual([1, 2, 5, 10, 20, 50, 100, 200, 500, 1000])
    expect(decadesBetween(0.004, 31000)).toEqual([0.01, 0.1, 1, 10, 100, 1000, 10000])
  })
})

describe('logAxisRange', () => {
  it('pads the data by 15% and keeps 1-2-5 ticks when three to seven fit', () => {
    const range = logAxisRange([0.52, 6.46], 1)
    expect(range.min).toBeCloseTo(0.52 / 1.15)
    expect(range.max).toBeCloseTo(6.46 * 1.15)
    expect(range.ticks).toEqual([0.5, 1, 2, 5])
  })

  it('falls back to whole decades when more than seven steps fit', () => {
    expect(logAxisRange([3, 31000], 100).ticks).toEqual([10, 100, 1000, 10000])
  })

  it('adds finer steps when 1-2-5 leaves fewer than three ticks', () => {
    expect(logAxisRange([3, 10], 0).ticks).toEqual([3, 5, 10])
    expect(logAxisRange([4, 10], 0).ticks).toEqual([4, 6, 8, 10])
    expect(logAxisRange([10, 18], 0).ticks).toEqual([10, 15, 20])
    expect(logAxisRange([4, 10], 0).max).toBeCloseTo(11.5)
  })

  it('takes the coarsest finer ladder that gives three ticks', () => {
    expect(logAxisRange([1.6, 4.5], 0).ticks).toEqual([2, 3, 5])
    expect(logAxisRange([4.6, 8.5], 0).ticks).toEqual([4, 6, 8])
  })

  it('rounds a narrow range out to the nearest steps', () => {
    expect(logAxisRange([1.05, 1.3], 1)).toEqual({ min: 0.5, max: 2, ticks: [0.5, 1, 2] })
  })

  it('reaches the minimum range and ignores values a log axis cannot show', () => {
    const range = logAxisRange([0, -2, 4, 9], 100)
    expect(range.max).toBeCloseTo(115)
    expect(range.ticks).toEqual([5, 10, 20, 50, 100])
  })

  it('still gives a usable axis without data', () => {
    expect(logAxisRange([], 1).ticks.length).toBeGreaterThanOrEqual(2)
  })
})

describe('linear axes', () => {
  it('rounds the top up to a nice value', () => {
    expect([0.7, 26.5, 100, 101, 7800].map(niceCeiling)).toEqual([0.8, 40, 100, 200, 8000])
  })

  it('starts at zero, keeps the minimum range and puts a tick halfway', () => {
    expect(linearAxisRange([17.4, 99.7], 100)).toEqual({ min: 0, max: 100, ticks: [0, 50, 100] })
    expect(linearAxisRange([], 100)).toEqual({ min: 0, max: 100, ticks: [0, 50, 100] })
  })
})

describe('fitted ranges', () => {
  it('pads a fitted linear axis by 10% and keeps the middle tick whole', () => {
    expect(fittedLinearRange([0, 10]).ticks).toEqual([0, 6, 12])
    expect(fittedLinearRange([3, 8]).max).toBe(10)
    expect(fittedLinearRange([12]).max).toBe(16)
    expect(fittedLinearRange([0.7]).max).toBe(0.8)
  })
})

describe('axisRangeOf', () => {
  it('fits the medians and the highest runs of the series it is given', () => {
    const wide = seriesOf('a', [{ median: 2, min: 1, max: 40 }, null])
    const narrow = seriesOf('b', [
      { median: 2, min: 1.5, max: 9 },
      { median: 3, min: 3, max: 3 },
    ])
    const axis = { kind: 'log', unit: 'ms', minRange: 1 } as const

    expect(axisRangeOf(axis, [wide, narrow]).max).toBeCloseTo(46)
    expect(axisRangeOf(axis, [narrow]).max).toBeCloseTo(10.35)
  })

  it('starts at the lowest median, not at a lowest run that no dot shows', () => {
    const axis = { kind: 'log', unit: 'ms', minRange: 1 } as const
    const library = seriesOf('a', [
      { median: 8075, min: 421, max: 9000 },
      { median: 30_910, min: 30_900, max: 30_920 },
    ])
    expect(axisRangeOf(axis, [library]).min).toBeCloseTo(8075 / 1.15)
  })

  it('reaches a library far above the rest on both kinds of axis', () => {
    const near = seriesOf('a', [{ median: 8, min: 7, max: 9 }])
    const far = seriesOf('b', [{ median: 21_729, min: 21_000, max: 22_000 }])
    const log = axisRangeOf({ kind: 'log', unit: 'ms', minRange: 1 }, [near, far])
    expect(log.max).toBeGreaterThanOrEqual(22_000)
    expect(log.min).toBeLessThanOrEqual(8)
    const linear = axisRangeOf({ kind: 'linear', unit: 'count', minRange: 10 }, [near, far])
    expect(linear).toMatchObject({ min: 0, max: 40_000 })
  })

  it('leaves the spread out of the range when the look does not draw it', () => {
    const spread = seriesOf('a', [
      { median: 1, min: 1, max: 1 },
      { median: 6, min: 4, max: 9 },
    ])
    const axis = { kind: 'log', unit: 'ms', minRange: 1 } as const
    expect(axisRangeOf(axis, [spread], rangeExtrasOf({})).max).toBeCloseTo(9 * 1.15)
    expect(axisRangeOf(axis, [spread], rangeExtrasOf({ hasSpread: false })).max).toBeCloseTo(
      6 * 1.15,
    )
  })

  it('takes in the reference line', () => {
    const above = seriesOf('b', [{ median: 3, min: 3, max: 3 }])
    const axis = { kind: 'log', unit: '×', minRange: 1 } as const
    const look = { referenceLine: { value: 0.5, label: 'reference' } }
    expect(axisRangeOf(axis, [above]).min).toBeGreaterThan(0.5)
    expect(axisRangeOf(axis, [above], rangeExtrasOf(look)).min).toBeLessThan(0.5)
  })
})
