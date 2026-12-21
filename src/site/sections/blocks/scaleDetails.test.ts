import { describe, expect, it } from 'vitest'
import { scalesOf } from '../../../analysis/scales.ts'
import { passScenarioLike, technologies } from '../../../analysis/testing/goldenCases.ts'
import type { ResultsByScale } from '../../../results/passTypes.ts'
import {
  deliveredEveryEvent,
  detailsByScale,
  detailsColumnsAt,
  hasRunsAt,
  isLostRun,
  runsOf,
  summariesOf,
  technologiesIn,
  technologiesWithDetails,
} from './scaleDetails.ts'

const { resultsByScale } = passScenarioLike({ userCount: 400, cpuSlowdown: 1 })
const scales = scalesOf(resultsByScale)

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

describe('detailsByScale', () => {
  it('offers every scale of the pass that saved a details run', () => {
    expect(detailsByScale(resultsByScale, scales, technologies).map(({ scale }) => scale)).toEqual([
      1, 2, 3, 4,
    ])
  })

  it('leaves out a scale without a details run', () => {
    const results = withoutDetailsAt(resultsByScale, 1)
    expect(
      detailsByScale(results, scalesOf(results), technologies).map(({ scale }) => scale),
    ).toEqual([2, 3, 4])
  })

  it('offers nothing when no library is shown', () => {
    expect(detailsByScale(resultsByScale, scales, [])).toEqual([])
  })
})

describe('detailsColumnsAt', () => {
  it('keeps the order and the subset of the libraries shown', () => {
    const columns = detailsColumnsAt(resultsByScale, 1, ['zustand', 'reatom'])
    expect(columns.map((column) => column.technology)).toEqual(['zustand', 'reatom'])
  })

  it('reads the summary of the details run of each cell', () => {
    const [reatom] = detailsColumnsAt(resultsByScale, 1, ['reatom'])
    expect(reatom?.summary.totals.renders).toBe(29884)
    expect(reatom?.summary.recomputes.visibleIds).toEqual({ actual: 8384, reference: 8384 })
  })
})

describe('runsOf', () => {
  it('gives a library a run at every scale, with no summary where it saved no details run', () => {
    const byScale = detailsByScale(withoutDetailsAt(resultsByScale, 1), scales, ['reatom'])
    const runs = runsOf(byScale, scales, 'reatom')
    expect(runs.map(({ scale, summary }) => [scale, summary?.app.features ?? null])).toEqual([
      [1, null],
      [2, 300],
      [3, 450],
      [4, 600],
    ])
    expect(summariesOf(runs).map(({ scale }) => scale)).toEqual([2, 3, 4])
  })
})

describe('lost runs', () => {
  it('tells a run that lost events from one that delivered every event', () => {
    const columns = detailsColumnsAt(resultsByScale, 2, technologies)
    expect(
      columns.filter(({ summary }) => isLostRun(summary)).map(({ technology }) => technology),
    ).toEqual(['redux'])
    expect(columns.filter(deliveredEveryEvent).map(({ technology }) => technology)).toEqual(
      technologies.filter((technology) => technology !== 'redux'),
    )
  })
})

describe('technologiesWithDetails', () => {
  it('names each library with details once, in the order of the libraries asked for', () => {
    const byScale = detailsByScale(withoutDetailsAt(resultsByScale, 1), scales, [
      'zustand',
      'reatom',
    ])
    expect(technologiesIn(byScale)).toEqual(['zustand', 'reatom'])
    expect(technologiesWithDetails(byScale, ['reatom', 'jotai', 'zustand'])).toEqual([
      'reatom',
      'zustand',
    ])
  })
})

describe('hasRunsAt', () => {
  it('counts runs without details as runs and a library without a cell as none', () => {
    const results = withoutDetailsAt(resultsByScale, 1)
    expect(hasRunsAt(results, 1, 'reatom')).toBe(true)
    expect(hasRunsAt(results, 1, 'reference')).toBe(false)
  })
})
