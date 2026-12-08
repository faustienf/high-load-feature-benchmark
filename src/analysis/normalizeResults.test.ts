import { describe, expect, it } from 'vitest'
import type { ScaleCell } from '../results/passTypes.ts'
import { haveSameResults, normalizeResultsByScale } from './normalizeResults.ts'
import {
  analysisGolden,
  mapScaleCells,
  migratedPass,
  passScenarioLike,
  technologies,
} from './testing/goldenCases.ts'

function withDetailsOnEveryRun(cell: ScaleCell): ScaleCell {
  const details = cell.runs.find((run) => run.details !== null)?.details ?? null
  return { ...cell, runs: cell.runs.map((run) => ({ ...run, details })) }
}

describe('normalizeResultsByScale', () => {
  it('leaves the saved pass as it is, like the original', () => {
    const normalized = migratedPass.scenarios.map(({ resultsByScale }) =>
      haveSameResults(
        normalizeResultsByScale(resultsByScale, technologies),
        resultsByScale,
        technologies,
      ),
    )
    expect(normalized).toEqual(analysisGolden.scenarios.map((entry) => entry.isNormalized))
    expect(
      migratedPass.scenarios.map(({ resultsByScale }) =>
        JSON.stringify(normalizeResultsByScale(resultsByScale, technologies)),
      ),
    ).toEqual(migratedPass.scenarios.map(({ resultsByScale }) => JSON.stringify(resultsByScale)))
  })

  it('keeps details only on the details run of each cell', () => {
    const { resultsByScale } = passScenarioLike({ userCount: 400, cpuSlowdown: 1 })
    const everyRun = mapScaleCells(resultsByScale, withDetailsOnEveryRun)
    expect(haveSameResults(everyRun, resultsByScale, technologies)).toBe(true)
    expect(normalizeResultsByScale(everyRun, technologies)).toEqual(resultsByScale)
  })

  it('drops technologies outside the given order and empty scales', () => {
    const { resultsByScale } = passScenarioLike({ userCount: 100, cpuSlowdown: 1 })
    expect(Object.keys(normalizeResultsByScale(resultsByScale, ['redux'])['1'] ?? {})).toEqual([
      'redux',
    ])
    expect(normalizeResultsByScale(resultsByScale, [])).toEqual({})
  })
})
