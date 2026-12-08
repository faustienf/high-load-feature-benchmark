import { describe, expect, it } from 'vitest'
import type { ScaleCell } from '../results/passTypes.ts'
import {
  cellIssues,
  deliveredShare,
  isHeapReadingExcluded,
  summarizeCell,
  trustedHeapReadings,
} from './cellStats.ts'
import { pickDetailsRun } from './detailsRun.ts'
import { goldenCases, mapScaleCells } from './testing/goldenCases.ts'

const detailsRunIndexOf = (cell: ScaleCell) => {
  const detailsRun = pickDetailsRun(cell)
  return detailsRun === null ? null : cell.runs.indexOf(detailsRun)
}

describe('cell statistics against the original', () => {
  describe.each(goldenCases)('$name', ({ results, golden }) => {
    it('gives the same medians, min and max of every metric', () => {
      expect(mapScaleCells(results, summarizeCell)).toEqual(
        mapScaleCells(golden.cells, (cell) => cell.stats),
      )
    })

    it('counts the same attempts, failed and hidden runs', () => {
      expect(mapScaleCells(results, cellIssues)).toEqual(
        mapScaleCells(golden.cells, (cell) => cell.issues),
      )
    })

    it('picks the same details run', () => {
      expect(mapScaleCells(results, detailsRunIndexOf)).toEqual(
        mapScaleCells(golden.cells, (cell) => cell.detailsRunIndex),
      )
    })

    it('gives the same delivered share of every run', () => {
      expect(mapScaleCells(results, (cell) => cell.runs.map(deliveredShare))).toEqual(
        mapScaleCells(golden.cells, (cell) => cell.deliveredPercentByRun),
      )
    })

    it('excludes the same heap readings', () => {
      const excluded = (cell: ScaleCell) =>
        cell.runs.map((run) => isHeapReadingExcluded(cell, run.mountHeapMb))
      expect(mapScaleCells(results, excluded)).toEqual(
        mapScaleCells(golden.cells, (cell) => cell.heapExcludedByRun),
      )
    })
  })
})

describe('trustedHeapReadings', () => {
  it('keeps readings within 10% or 1 MB of the largest and drops non-positive ones', () => {
    expect(trustedHeapReadings([57.9, 55, 51.2, 0, -1])).toEqual([57.9, 55])
    expect(trustedHeapReadings([4, 3.2, 2.9])).toEqual([4, 3.2])
  })
})
