import { describe, expect, it } from 'vitest'
import type { RunResult } from '../results/passTypes.ts'
import { pickDetailsRun } from './detailsRun.ts'
import { goldenCases, mapScaleCells, migratedPass } from './testing/goldenCases.ts'
import { endLoadPercentOf, toRunResult } from './runRecord.ts'

const runsWithDetails = migratedPass.scenarios.flatMap(({ scenario, resultsByScale }) =>
  Object.values(resultsByScale).flatMap((cells) =>
    Object.values(cells).flatMap((cell) =>
      cell.runs.flatMap((run) => (run.details === null ? [] : [{ run, scenario }])),
    ),
  ),
)

describe('endLoadPercentOf', () => {
  it.each(goldenCases)('$name: same end-of-ramp load as the original', (entry) => {
    const endLoad = (run: RunResult | null) =>
      run?.details ? endLoadPercentOf(run.details.samples, entry.durationMs) : null
    expect(mapScaleCells(entry.results, (cell) => endLoad(pickDetailsRun(cell)))).toEqual(
      mapScaleCells(entry.golden.cells, (cell) => cell.endLoadPercentFromSamples),
    )
  })

  it('needs the five last schedule seconds', () => {
    const sample = { events: 1, eventTimeMs: 1, loadPercent: 10, backlog: 0, uiLatencyMs: 1 }
    expect(
      endLoadPercentOf(
        Array.from({ length: 30 }, () => sample),
        30_000,
      ),
    ).toBe(10)
    expect(
      endLoadPercentOf(
        Array.from({ length: 29 }, () => sample),
        30_000,
      ),
    ).toBeNull()
    expect(endLoadPercentOf([], 0)).toBeNull()
  })
})

describe('toRunResult', () => {
  it('rebuilds every stored details run from its own summary and samples', () => {
    const rebuilt = runsWithDetails.map(({ run, scenario }) =>
      run.details
        ? toRunResult(run.details.summary, run.details.samples, scenario.durationMs, run.measuredAt)
        : null,
    )
    expect(rebuilt).toEqual(runsWithDetails.map(({ run }) => run))
    expect(rebuilt).toHaveLength(70)
  })
})
