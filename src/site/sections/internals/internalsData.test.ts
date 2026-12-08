import { describe, expect, it } from 'vitest'
import { scalesOf } from '../../../analysis/scales.ts'
import { passScenarioLike, technologies } from '../../../analysis/testing/goldenCases.ts'
import type { ResultsByScale } from '../../../results/passTypes.ts'
import {
  detailsColumnsAt,
  effectiveScale,
  scalesWithDetails,
  sharedValue,
} from './internalsData.ts'

const { resultsByScale } = passScenarioLike({ userCount: 400, cpuSlowdown: 1 })

function withoutDetailsAt(results: ResultsByScale, scale: number): ResultsByScale {
  const cells = results[scale] ?? {}
  const stripped = Object.fromEntries(
    Object.entries(cells).map(([technology, cell]) => [
      technology,
      { ...cell, runs: cell.runs.map((run) => ({ ...run, details: null })) },
    ]),
  )
  return { ...results, [scale]: stripped }
}

describe('scalesWithDetails', () => {
  it('offers every scale of the pass that saved run details', () => {
    expect(scalesWithDetails(resultsByScale, scalesOf(resultsByScale), technologies)).toEqual([
      1, 2, 3, 4,
    ])
  })

  it('leaves out a scale without details', () => {
    const results = withoutDetailsAt(resultsByScale, 1)
    expect(scalesWithDetails(results, scalesOf(results), technologies)).toEqual([2, 3, 4])
  })

  it('offers nothing when no library is shown', () => {
    expect(scalesWithDetails(resultsByScale, scalesOf(resultsByScale), [])).toEqual([])
  })
})

describe('effectiveScale', () => {
  it('keeps a requested scale that has details', () => {
    expect(effectiveScale([1, 2, 3], 2)).toBe(2)
  })

  it('falls back to the smallest scale with details', () => {
    expect(effectiveScale([2, 3], null)).toBe(2)
    expect(effectiveScale([2, 3], 1)).toBe(2)
    expect(effectiveScale([], 1)).toBeNull()
  })
})

describe('detailsColumnsAt', () => {
  it('keeps the order and the subset of the libraries shown', () => {
    const columns = detailsColumnsAt(resultsByScale, 1, ['zustand', 'reatom'])
    expect(columns.map((column) => column.technology)).toEqual(['zustand', 'reatom'])
  })

  it('reads the summary of the median run of each cell', () => {
    const [reatom] = detailsColumnsAt(resultsByScale, 1, ['reatom'])
    expect(reatom?.summary.totals.renders).toBe(29884)
    expect(reatom?.summary.recomputes.visibleIds).toEqual({ actual: 8384, reference: 8384 })
  })

  it('flags no heap reading of the published pass as failed', () => {
    const columns = scalesOf(resultsByScale).flatMap((scale) =>
      detailsColumnsAt(resultsByScale, scale, technologies),
    )
    expect(columns.some((column) => column.isHeapExcluded)).toBe(false)
  })
})

describe('sharedValue', () => {
  it('returns the value every column shares', () => {
    expect(sharedValue([3, 3, 3])).toBe(3)
  })

  it('returns null when the values differ or there are none', () => {
    expect(sharedValue([3, 4])).toBeNull()
    expect(sharedValue([])).toBeNull()
  })
})
