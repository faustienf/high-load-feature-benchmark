import { describe, expect, it } from 'vitest'
import type { StatsByScale } from '../../../analysis/statsByScale.ts'
import { buildStatsByScale } from '../../../analysis/statsByScale.ts'
import { passScenarioLike, technologies } from '../../../analysis/testing/goldenCases.ts'
import { buildPalette } from '../../palette/palette.ts'
import { detailsByScale, everyColumnOf } from '../blocks/scaleDetails.ts'
import {
  featureEventColumnsOf,
  featureEventRowsOf,
  eventWindowSeconds,
  eventWindowText,
  largestEventMs,
  largestEventText,
  looseRunsNotes,
  noReadingNotes,
  readingText,
} from './featureEvents.ts'

const nbsp = '\u00a0'
const wordJoiner = '\u2060'
const palette = buildPalette(technologies)
const nameOf = (technology: string) => palette.of(technology).label
const { resultsByScale } = passScenarioLike({ userCount: 400, cpuSlowdown: 1 })
const grid = buildStatsByScale(resultsByScale, technologies)
const columns = everyColumnOf(detailsByScale(resultsByScale, grid.scales, technologies))

function withoutFeatureReadingAt(technology: string, scale: number): StatsByScale {
  const index = grid.scales.indexOf(scale)
  return {
    ...grid,
    rows: grid.rows.map((row) =>
      row.technology !== technology
        ? row
        : {
            ...row,
            byScale: row.byScale.map((stats, at) =>
              at === index && stats !== null ? { ...stats, appEventTimeMs: null } : stats,
            ),
          },
    ),
  }
}

describe('feature events', () => {
  it('names the event-cost window from the runs', () => {
    expect(eventWindowSeconds(columns)).toBe(5)
    expect(eventWindowText(columns)).toBe(`5${nbsp}s`)
  })

  it('names the window in the note on a missing feature reading', () => {
    const missing = withoutFeatureReadingAt('reatom', 2)
    const rows = featureEventRowsOf(missing, technologies)
    expect(noReadingNotes(rows, missing, nameOf, eventWindowText(columns))).toEqual([
      `No feature event time for Reatom at scale 2: no run delivered every event of the first 5${nbsp}s.`,
    ])
    expect(
      noReadingNotes(
        featureEventRowsOf(grid, technologies),
        grid,
        nameOf,
        eventWindowText(columns),
      ),
    ).toEqual([])
  })

  it('keeps the range of runs far apart on one line', () => {
    const { resultsByScale: slowResults } = passScenarioLike({ userCount: 400, cpuSlowdown: 4 })
    const slowGrid = buildStatsByScale(slowResults, technologies)
    const [firstNote] = looseRunsNotes(
      featureEventRowsOf(slowGrid, technologies),
      nameOf,
      featureEventColumnsOf(slowGrid),
      slowGrid.scales,
    )
    expect(firstNote).toBe(
      `Runs ×2 or more apart in feature event time at scale 1: Reatom 0.9–${wordJoiner}2.6 ms, Jotai 2.6–${wordJoiner}10.8 ms and Nano Stores 0.9–${wordJoiner}3.0 ms.`,
    )
  })

  it('prints the largest median, the full bar, as its own cell prints it', () => {
    const largest = largestEventMs(grid)
    const columnAt = featureEventColumnsOf(grid)
    const cells = featureEventRowsOf(grid, technologies).flatMap((row) => row.cells)
    const texts = cells.flatMap(({ scale, feature, board }) =>
      [feature, board]
        .filter((reading) => reading?.median === largest)
        .map((reading) => readingText(reading, columnAt(scale))),
    )
    expect(texts).toEqual([largestEventText(grid, columnAt)])
    expect(largestEventText({ ...grid, scales: [], rows: [] }, columnAt)).toBeNull()
  })
})
