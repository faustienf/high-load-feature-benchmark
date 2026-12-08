import { describe, expect, it } from 'vitest'
import type { ResultsByScale, RunResult, ScaleCell } from '../results/passTypes.ts'
import { summarizeCell } from './cellStats.ts'
import { buildStatsByScale } from './statsByScale.ts'
import { goldenCases, technologies } from './testing/goldenCases.ts'

function runWith(boardEventTimeMs: number | null, wasHidden = false): RunResult {
  return {
    boardEventTimeMs,
    appEventTimeMs: null,
    filterSortEventTimeMs: null,
    endLoadPercent: null,
    mountTimeMs: null,
    mountHeapMb: null,
    deriveMs: null,
    uiLatencyP95Ms: null,
    mismatchCount: 0,
    mismatches: [],
    delivered: 10,
    scheduled: 10,
    wasHidden,
    measuredAt: '2026-01-01T00:00:00.000Z',
    details: null,
  }
}

function cellOf(...runs: RunResult[]): ScaleCell {
  return { runs, failedRuns: 0 }
}

describe('buildStatsByScale', () => {
  it('lists scales in ascending order and rows in the given technology order', () => {
    const results: ResultsByScale = {
      '2': { b: cellOf(runWith(4)), a: cellOf(runWith(3)) },
      '1': { a: cellOf(runWith(1), runWith(2), runWith(9, true)) },
    }
    const grid = buildStatsByScale(results, ['b', 'a', 'c'])

    expect(grid.scales).toEqual([1, 2])
    expect(grid.rows.map((row) => row.technology)).toEqual(['b', 'a', 'c'])
    expect(grid.rows[1]?.byScale.map((stats) => stats?.boardEventTimeMs)).toEqual([
      { median: 1.5, min: 1, max: 2 },
      { median: 3, min: 3, max: 3 },
    ])
  })

  it('leaves a gap where a technology has no cell or no counted run', () => {
    const results: ResultsByScale = {
      '1': { a: cellOf(runWith(1, true)) },
      '2': { a: cellOf(runWith(2)) },
    }
    const [row] = buildStatsByScale(results, ['a', 'missing']).rows

    expect(row?.byScale[0]).toBeNull()
    expect(buildStatsByScale(results, ['missing']).rows[0]?.byScale).toEqual([null, null])
  })

  it.each(goldenCases)('$name: every cell matches summarizeCell', ({ results }) => {
    const grid = buildStatsByScale(results, technologies)
    for (const row of grid.rows) {
      row.byScale.forEach((stats, index) => {
        const cell = results[String(grid.scales[index])]?.[row.technology]
        expect(stats).toEqual(cell === undefined ? null : summarizeCell(cell))
      })
    }
  })
})
