import { describe, expect, it } from 'vitest'
import { buildStatsByScale } from '../../../analysis/statsByScale.ts'
import { goldenCases, technologies } from '../../../analysis/testing/goldenCases.ts'
import type { ResultsByScale, RunResult } from '../../../results/passTypes.ts'
import {
  eventTimeGrowthOf,
  heapExclusionNote,
  scalingMetricsFor,
  unmeasuredNotes,
} from './scalingMetrics.ts'

const [firstCase] = goldenCases

function run(fields: Partial<RunResult> = {}): RunResult {
  return {
    boardEventTimeMs: 1,
    appEventTimeMs: null,
    filterSortEventTimeMs: 2,
    endLoadPercent: 20,
    mountTimeMs: 10,
    mountHeapMb: null,
    deriveMs: null,
    uiLatencyP95Ms: 5,
    mismatchCount: 0,
    mismatches: [],
    delivered: 10,
    scheduled: 10,
    wasHidden: false,
    measuredAt: '2026-01-01T00:00:00.000Z',
    details: null,
    ...fields,
  }
}

function resultsOf(byScale: Readonly<Record<string, readonly RunResult[]>>): ResultsByScale {
  return Object.fromEntries(
    Object.entries(byScale).map(([scale, runs]) => [scale, { a: { runs, failedRuns: 0 } }]),
  )
}

describe('scalingMetricsFor', () => {
  it('shows all five charts for the measured pass', () => {
    const grid = buildStatsByScale(firstCase?.results ?? {}, technologies)
    expect(scalingMetricsFor(grid).map((metric) => metric.id)).toEqual([
      'growth',
      'filter',
      'delivered',
      'heap',
      'derive',
    ])
    expect(unmeasuredNotes(grid)).toEqual([])
  })

  it('leaves out growth with one scale, and heap and derive when nothing measured them', () => {
    const grid = buildStatsByScale(resultsOf({ '1': [run()] }), ['a'])
    expect(scalingMetricsFor(grid).map((metric) => metric.id)).toEqual(['filter', 'delivered'])
    expect(unmeasuredNotes(grid)).toHaveLength(2)
  })

  it('tells a failed heap reading apart from a missing one', () => {
    const failed = buildStatsByScale(resultsOf({ '1': [run({ mountHeapMb: -2 })] }), ['a'])
    const missing = buildStatsByScale(resultsOf({ '1': [run()] }), ['a'])
    expect(unmeasuredNotes(failed)[0]).toMatch(/zero or below/)
    expect(unmeasuredNotes(missing)[0]).toMatch(/expose-gc/)
  })
})

describe('event time growth', () => {
  it('divides each median by the first measured one and has no run range', () => {
    const grid = buildStatsByScale(
      resultsOf({
        '1': [run({ boardEventTimeMs: 2 })],
        '2': [run({ boardEventTimeMs: 3 })],
        '3': [run({ boardEventTimeMs: 5 })],
      }),
      ['a'],
    )
    const [row] = grid.rows
    if (row === undefined) throw new Error('the grid has no row')
    expect(eventTimeGrowthOf(row)).toEqual([
      { median: 1, min: 1, max: 1 },
      { median: 1.5, min: 1.5, max: 1.5 },
      { median: 2.5, min: 2.5, max: 2.5 },
    ])
  })
})

describe('heapExclusionNote', () => {
  it('counts the readings left out for the libraries shown only', () => {
    const results: ResultsByScale = {
      '1': {
        a: { runs: [run({ mountHeapMb: 20 }), run({ mountHeapMb: 5 })], failedRuns: 0 },
        b: { runs: [run({ mountHeapMb: 20 }), run({ mountHeapMb: 1 })], failedRuns: 0 },
      },
    }
    const grid = buildStatsByScale(results, ['a', 'b'])
    expect(heapExclusionNote(grid, ['a'])).toBe('Left out as failed readings: 1 of 2.')
    expect(heapExclusionNote(grid, ['a', 'b'])).toBe('Left out as failed readings: 2 of 4.')
    expect(heapExclusionNote(buildStatsByScale(resultsOf({ '1': [run()] }), ['a']), ['a'])).toBe(
      null,
    )
  })
})
