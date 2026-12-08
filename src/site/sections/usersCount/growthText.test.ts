import { describe, expect, it } from 'vitest'
import type { Spread } from '../../../analysis/spread.ts'
import type { UserCountGrowth } from '../../../analysis/userCountSweep.ts'
import { chartColumns } from '../../charts/chartColumns.ts'
import { buildPalette } from '../../palette/palette.ts'
import type { GrowthRow } from './growthText.ts'
import { endpointFormat, endpointsText, growthColumn } from './growthText.ts'

const palette = buildPalette(['reatom', 'redux', 'zustand'])

const userCounts = [100, 400, 1600]

function growthOf(median: number, min: number, max: number): UserCountGrowth {
  return {
    median,
    min,
    max,
    firstUserCount: 100,
    lastUserCount: 1600,
    firstMedian: 1,
    lastMedian: 1,
  }
}

function rowOf(
  technology: string,
  growth: UserCountGrowth | null,
  points: readonly (Spread | null)[] = [],
): GrowthRow {
  return { style: palette.of(technology), growth, points }
}

describe('growth per 100 users', () => {
  it('signs every value and prints the whole panel with the same decimals', () => {
    const column = growthColumn(
      [rowOf('reatom', growthOf(5.1, 3.45, 5.57)), rowOf('redux', growthOf(12.23, 8.69, 12.96))],
      'ms',
    )
    expect(column.spread(5.1, 3.45, 5.57)).toEqual({ value: '+5.1 ms', range: '+3.5–5.6 ms' })
    expect(column.spread(12.23, 8.69, 12.96)).toEqual({ value: '+12.2 ms', range: '+8.7–13.0 ms' })
  })

  it('adds one decimal for the whole panel at most and drops a range that still reads as one value', () => {
    const rows = [
      rowOf('reatom', growthOf(0.9333, 0.9267, 0.9467)),
      rowOf('redux', growthOf(0.9667, 0.9667, 0.9733)),
      rowOf('zustand', growthOf(0.32, 0.32, 0.32)),
    ]
    const column = growthColumn(rows, 'MB')
    expect(
      rows.map(({ growth }) => growth && column.spread(growth.median, growth.min, growth.max)),
    ).toEqual([
      { value: '+0.93 MB', range: '+0.93–0.95 MB' },
      { value: '+0.97 MB', range: null },
      { value: '+0.32 MB', range: null },
    ])
  })

  it('keeps both signs when a range crosses zero', () => {
    const column = growthColumn([rowOf('reatom', growthOf(0.04, -0.02, 0.12))], 'ms')
    expect(column.spread(0.04, -0.02, 0.12)).toEqual({
      value: '+0.04 ms',
      range: '-0.02\u2009–\u2009+0.12 ms',
    })
  })
})

describe('growth endpoints', () => {
  const points = {
    reatom: [{ median: 0.43, min: 0.42, max: 0.45 }, null, { median: 2.09, min: 1.98, max: 2.14 }],
    redux: [{ median: 0.99, min: 0.97, max: 1.02 }, null, { median: 11.39, min: 10.5, max: 11.7 }],
  }
  const rows = [
    rowOf(
      'reatom',
      { ...growthOf(0.11, 0.1, 0.11), firstMedian: 0.43, lastMedian: 2.09 },
      points.reatom,
    ),
    rowOf(
      'redux',
      { ...growthOf(0.69, 0.63, 0.72), firstMedian: 0.99, lastMedian: 11.39 },
      points.redux,
    ),
  ]
  const formatEnd = endpointFormat(rows, userCounts, 'ms')

  it('formats the fewest and the most users as two columns', () => {
    expect(rows.map(({ growth }) => growth && endpointsText(growth, formatEnd))).toEqual([
      '100 → 1,600: 0.43 ms → 2.1 ms',
      '100 → 1,600: 0.99 ms → 11.4 ms',
    ])
  })

  it('prints an endpoint exactly as the chart readout at that user count', () => {
    const columns = chartColumns(rows, 'ms', userCounts.length)
    const first = columns(0)
    const last = columns(2)
    expect(formatEnd(100, 0.99)).toBe(first.spread(0.99, 0.97, 1.02).value)
    expect(formatEnd(1600, 11.39)).toBe(last.spread(11.39, 10.5, 11.7).value)
  })
})
