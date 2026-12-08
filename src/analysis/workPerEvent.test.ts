import { describe, expect, it } from 'vitest'
import { derivedNames } from '../core/types.ts'
import { pickDetailsRun } from './detailsRun.ts'
import {
  analysisGolden,
  goldenCases,
  mapScaleCells,
  passScenarioLike,
} from './testing/goldenCases.ts'
import { cellAt } from './scales.ts'
import { recomputeTotalsOf } from './workPerEvent.ts'

describe('recomputeTotalsOf', () => {
  it('sums the derived values in the order of the original', () => {
    expect([...derivedNames]).toEqual(analysisGolden.derivedNames)
  })

  it.each(goldenCases)('$name: same totals and extra work per board event', (entry) => {
    const totals = mapScaleCells(entry.results, (cell) => {
      const details = pickDetailsRun(cell)?.details ?? null
      return details === null ? null : recomputeTotalsOf(details.summary)
    })
    expect(totals).toEqual(mapScaleCells(entry.golden.cells, (cell) => cell.work))
  })

  it('shows Reatom at the reference and Zustand far above it', () => {
    const { resultsByScale } = passScenarioLike({ userCount: 400, cpuSlowdown: 1 })
    const ratioOf = (technology: string) => {
      const cell = cellAt(resultsByScale, 1, technology)
      const details = cell === null ? null : (pickDetailsRun(cell)?.details ?? null)
      return details === null ? null : recomputeTotalsOf(details.summary).ratio
    }
    expect(ratioOf('reatom')).toBe(1)
    expect(ratioOf('zustand')).toBeGreaterThan(2.8)
  })
})
