import { describe, expect, it } from 'vitest'
import { recordFromKeys } from '../core/recordFromKeys.ts'
import type { Baseline, Score, ScoreCell, Scoreboard } from './scoreboard.ts'
import { blockScheduleOf, buildScoreboard, formatScore, scaleCoverageNote } from './scoreboard.ts'
import { originalRules } from './scoringRules.ts'
import type { OriginalFactor } from './scoringRules.ts'
import type { ScoreFactor } from './severity.ts'
import type { BaselineFactor, GoldenAnalysis, GoldenScoreboard } from './testing/goldenCases.ts'
import {
  analysisGolden,
  goldenCases,
  mapScaleCells,
  passScenarioLike,
  technologies,
} from './testing/goldenCases.ts'

const goldenDigits = 12

function nearGolden(value: number | null) {
  return value === null ? null : expect.closeTo(value, goldenDigits)
}

const baselineFactors: readonly BaselineFactor[] = [
  'eventTime',
  'filterSort',
  'mountTime',
  'recomputes',
]

function perBlock<T>(cells: ReadonlyArray<ScoreCell | null>, read: (cell: ScoreCell) => T[]) {
  return cells.map((cell) => (cell === null ? null : read(cell)))
}

function scoreSummary(score: Score) {
  return { severity: score.value, text: formatScore(score), note: scaleCoverageNote(score) }
}

function asGoldenScoreboard(board: Scoreboard): GoldenScoreboard {
  return {
    scales: board.scales,
    rows: board.rows.map(({ technology, score, cells }) => ({
      technology,
      score: score && scoreSummary(score),
      blocks: perBlock(cells, (cell) => cell.blocks.map((block) => block.severity)),
      deciding: perBlock(cells, (cell) => cell.blocks.map((block) => block.decidingFactor)),
      loadPercent: perBlock(cells, (cell) => cell.blocks.map((block) => block.loadPercent)),
    })),
  }
}

function withNearSeverities(golden: GoldenScoreboard | undefined) {
  if (golden === undefined) throw new Error('the golden has no scoreboard for this factor set')
  return {
    ...golden,
    rows: golden.rows.map((row) => ({
      ...row,
      score: row.score && { ...row.score, severity: nearGolden(row.score.severity) },
      blocks: row.blocks.map((severities) => severities && severities.map(nearGolden)),
    })),
  }
}

function isLogarithmic(factor: OriginalFactor) {
  return originalRules.factorRules[factor].scale.interpolation === 'logarithmic'
}

function withNearReadings(readings: GoldenAnalysis['readings']) {
  return mapScaleCells(readings, (severitiesByFactor) =>
    recordFromKeys(originalRules.factors, (factor) =>
      isLogarithmic(factor)
        ? severitiesByFactor[factor].map(nearGolden)
        : severitiesByFactor[factor],
    ),
  )
}

function byTechnologyAndScale<Value>(board: Scoreboard, describe: (cell: ScoreCell) => Value) {
  return Object.fromEntries(
    board.rows.map(({ technology, cells }) => [
      technology,
      Object.fromEntries(
        cells.flatMap((cell) => (cell === null ? [] : [[String(cell.scale), describe(cell)]])),
      ),
    ]),
  )
}

function factorSeverities(cell: ScoreCell) {
  return Object.fromEntries(
    originalRules.factors.map((factor) => [
      factor,
      cell.blocks.map((block) => block.readings[factor]?.severity ?? null),
    ]),
  )
}

function baselineName(baseline: Baseline | null) {
  if (baseline === null) return null
  return baseline.kind === 'fastest' ? baseline.technology : baseline.kind
}

function baselineNames(cell: ScoreCell) {
  const firstReadings = cell.blocks[0]?.readings
  return Object.fromEntries(
    baselineFactors.map((factor) => [
      factor,
      baselineName(firstReadings?.[factor]?.baseline ?? null),
    ]),
  )
}

function factorsOf(setName: string): readonly ScoreFactor[] {
  const factors = analysisGolden.factorSets[setName]
  if (factors === undefined) throw new Error(`the golden has no factor set ${setName}`)
  return factors
}

const factorSetCases = goldenCases.flatMap((entry) =>
  Object.keys(entry.golden.scoreboards).map((setName) => ({
    ...entry,
    setName,
    factors: factorsOf(setName),
  })),
)

describe('Score and heatmap against the original', () => {
  it('lists the technologies of the pass in the same order', () => {
    expect(technologies).toEqual(analysisGolden.technologies)
  })

  it.each(analysisGolden.scenarios)(
    'cuts $scenario.durationMs ms into the same blocks',
    ({ scenario, schedule }) => {
      const { scheduleSeconds, blockCount } = blockScheduleOf(scenario.durationMs)
      expect({ scheduleSeconds, bucketCount: blockCount }).toEqual(schedule)
    },
  )

  it.each(factorSetCases)(
    '$name, factors "$setName": same Score, block severities and deciding factors',
    ({ results, durationMs, cpuSlowdown, golden, setName, factors }) => {
      const scenario = { durationMs, cpuSlowdown }
      const board = buildScoreboard(results, scenario, factors, technologies, originalRules)
      expect(asGoldenScoreboard(board)).toEqual(withNearSeverities(golden.scoreboards[setName]))
    },
  )

  it.each(goldenCases)(
    '$name: same severity and baseline of every factor in every block',
    ({ results, durationMs, cpuSlowdown, golden }) => {
      const board = buildScoreboard(
        results,
        { durationMs, cpuSlowdown },
        originalRules.factors,
        technologies,
        originalRules,
      )
      expect({
        readings: byTechnologyAndScale(board, factorSeverities),
        baselines: byTechnologyAndScale(board, baselineNames),
      }).toEqual({ readings: withNearReadings(golden.readings), baselines: golden.baselines })
    },
  )
})

describe('Score headline numbers under the original rules', () => {
  const scoresAt = (userCount: number, cpuSlowdown: number, factors: readonly ScoreFactor[]) => {
    const { scenario, resultsByScale } = passScenarioLike({ userCount, cpuSlowdown })
    const board = buildScoreboard(resultsByScale, scenario, factors, technologies, originalRules)
    return {
      scales: board.scales,
      scores: Object.fromEntries(
        board.rows.map(({ technology, score }) => [technology, score?.value.toFixed(2)]),
      ),
    }
  }

  it('reproduces the published Score at 400 users, CPU x1, scales 1 to 4', () => {
    expect(scoresAt(400, 1, originalRules.defaultFactors)).toEqual({
      scales: [1, 2, 3, 4],
      scores: {
        nanostores: '0.03',
        reatom: '0.51',
        xstate: '1.32',
        jotai: '1.45',
        zustand: '2.38',
        redux: '4.00',
        'tanstack-query': '4.00',
      },
    })
  })

  it('makes Nano Stores and Reatom equal once mount time counts', () => {
    const { scores } = scoresAt(400, 1, [...originalRules.defaultFactors, 'mountTime'])
    expect([scores['nanostores'], scores['reatom']]).toEqual(['1.44', '1.44'])
  })

  it('saturates for everyone at CPU x4', () => {
    expect(Object.values(scoresAt(400, 4, originalRules.defaultFactors).scores)).toEqual([
      '3.96',
      '4.00',
      '4.00',
      '3.96',
      '3.98',
      '3.98',
      '4.00',
    ])
  })
})

describe('scaleCoverageNote', () => {
  it('names the share of scored scales only when some scale has no score', () => {
    expect(scaleCoverageNote({ value: 1, scoredScaleCount: 3, scaleCount: 4 })).toBe(
      '3 of 4 scales',
    )
    expect(scaleCoverageNote({ value: 1, scoredScaleCount: 4, scaleCount: 4 })).toBeNull()
  })
})

describe('Score blocks', () => {
  it('cuts a 30 s schedule into ten 3-second blocks', () => {
    expect(blockScheduleOf(30_000)).toEqual({ scheduleSeconds: 30, blockCount: 10 })
    expect(blockScheduleOf(10_500)).toEqual({ scheduleSeconds: 10, blockCount: 4 })
  })

  it('measures ratios against the fastest of all technologies in the column', () => {
    const { scenario, resultsByScale } = passScenarioLike({ userCount: 400, cpuSlowdown: 1 })
    const board = buildScoreboard(
      resultsByScale,
      scenario,
      ['eventTime'],
      technologies,
      originalRules,
    )
    const baselines = board.rows.map(
      (row) => row.cells[0]?.blocks[0]?.readings.eventTime?.baseline ?? null,
    )
    expect(new Set(baselines.map((baseline) => JSON.stringify(baseline)))).toEqual(
      new Set([JSON.stringify({ kind: 'fastest', technology: 'nanostores', value: 0.61 })]),
    )
  })

  it('weights the last, shorter block by its seconds', () => {
    const { scenario, resultsByScale } = passScenarioLike({ userCount: 100, cpuSlowdown: 1 })
    const board = buildScoreboard(
      resultsByScale,
      { ...scenario, durationMs: scenario.durationMs - 1000 },
      ['load'],
      technologies,
      originalRules,
    )
    const lastBlock = board.rows[0]?.cells[0]?.blocks.at(-1)
    expect([lastBlock?.startSecond, lastBlock?.endSecond]).toEqual([27, 29])
  })
})
