import { describe, expect, it } from 'vitest'
import type { ResultsByScale } from '../results/passTypes.ts'
import { scaleScoresOf } from './scaleScore.ts'
import type { ScaleScore } from './scaleScore.ts'
import { buildScoreboard, formatScore } from './scoreboard.ts'
import type { Scoreboard } from './scoreboard.ts'
import { scoringRules } from './scoringRules.ts'
import type { CurrentFactor } from './scoringRules.ts'
import { maxSeverity } from './severity.ts'
import { fourFactorPreview } from './testing/calibrationPreviews.ts'
import { passScenarioLike, technologies } from './testing/goldenCases.ts'

const factorSets: ReadonlyArray<readonly CurrentFactor[]> = [
  scoringRules.defaultFactors,
  fourFactorPreview,
  ['load'],
  ['eventTime', 'mountTime'],
  ['lostEvents'],
]

function boardOf(
  userCount: number,
  cpuSlowdown: number,
  factors: readonly CurrentFactor[] = scoringRules.defaultFactors,
) {
  const { scenario, resultsByScale } = passScenarioLike({ userCount, cpuSlowdown })
  return buildScoreboard(resultsByScale, scenario, factors, technologies, scoringRules)
}

function printedScaleScores(board: Scoreboard) {
  return Object.fromEntries(
    board.rows.map((row) => [
      row.technology,
      scaleScoresOf(row).map((score) => (score === null ? null : formatScore(score))),
    ]),
  )
}

function weightedMean(scores: ReadonlyArray<ScaleScore | null>) {
  let seconds = 0
  let weighted = 0
  for (const score of scores) {
    if (score === null) continue
    seconds += score.scoredSeconds
    weighted += score.value * score.scoredSeconds
  }
  return weighted / seconds
}

function withTimedOutCell(results: ResultsByScale, scale: number, technology: string) {
  const cells = results[scale] ?? {}
  return { ...results, [scale]: { ...cells, [technology]: { runs: [], failedRuns: 3 } } }
}

describe('scale Score', () => {
  it.each([100, 1600])(
    'equals the overall Score when the pass has one scale (%i users)',
    (userCount) => {
      for (const factors of factorSets) {
        const board = boardOf(userCount, 1, factors)
        expect(board.scales).toHaveLength(1)
        for (const row of board.rows) {
          const [only] = scaleScoresOf(row)
          expect(only?.value ?? null).toBe(row.score?.value ?? null)
        }
      }
    },
  )

  it.each([1, 4])(
    'adds up to the overall Score by scored seconds at 400 users, CPU x%i',
    (cpuSlowdown) => {
      for (const factors of factorSets) {
        for (const row of boardOf(400, cpuSlowdown, factors).rows) {
          const scores = scaleScoresOf(row)
          expect(scores.filter((score) => score !== null)).toHaveLength(
            row.score?.scoredScaleCount ?? 0,
          )
          if (row.score !== null) expect(weightedMean(scores)).toBeCloseTo(row.score.value, 12)
        }
      }
    },
  )

  it('lines up with the scales of the board', () => {
    const board = boardOf(400, 1)
    for (const row of board.rows) {
      expect(scaleScoresOf(row).map((score) => score?.scale)).toEqual(board.scales)
    }
  })

  it('reads the default Score of every scale at 400 users, CPU x1', () => {
    expect(printedScaleScores(boardOf(400, 1))).toEqual({
      reatom: ['0.5', '1.2', '1.0', '0.7'],
      redux: ['2.9', '3.9', '4.0', '4.0'],
      jotai: ['0.7', '1.1', '0.9', '0.7'],
      nanostores: ['0.5', '0.7', '1.1', '1.0'],
      zustand: ['1.6', '1.7', '1.3', '1.6'],
      xstate: ['1.3', '0.7', '0.2', '0.6'],
      'tanstack-query': ['3.2', '3.7', '3.7', '3.8'],
    })
  })

  it('reads the default Score of every scale at 400 users, CPU x4', () => {
    expect(printedScaleScores(boardOf(400, 4))).toEqual({
      reatom: ['1.7', '3.2', '2.7', '3.4'],
      redux: ['4.0', '4.0', '4.0', '4.0'],
      jotai: ['2.7', '3.2', '3.2', '3.5'],
      nanostores: ['1.6', '2.3', '2.3', '3.0'],
      zustand: ['3.2', '3.3', '3.6', '3.7'],
      xstate: ['2.5', '2.9', '3.1', '3.6'],
      'tanstack-query': ['4.0', '4.0', '4.0', '4.0'],
    })
  })

  it('reads the four-factor preview Score of every scale at 400 users, CPU x1', () => {
    expect(printedScaleScores(boardOf(400, 1, fourFactorPreview))).toEqual({
      reatom: ['0.0', '0.4', '0.0', '0.2'],
      redux: ['2.9', '3.9', '4.0', '4.0'],
      jotai: ['0.7', '1.1', '0.9', '0.7'],
      nanostores: ['0.0', '0.1', '0.0', '0.0'],
      zustand: ['1.6', '1.7', '1.3', '1.6'],
      xstate: ['1.3', '0.7', '0.2', '0.6'],
      'tanstack-query': ['2.9', '3.2', '2.8', '3.1'],
    })
  })

  it('reads the four-factor preview Score of every scale at 400 users, CPU x4', () => {
    expect(printedScaleScores(boardOf(400, 4, fourFactorPreview))).toEqual({
      reatom: ['1.7', '3.2', '2.7', '3.4'],
      redux: ['4.0', '4.0', '4.0', '4.0'],
      jotai: ['2.7', '3.2', '3.2', '3.5'],
      nanostores: ['1.6', '2.3', '2.3', '3.0'],
      zustand: ['3.2', '3.3', '3.6', '3.7'],
      xstate: ['2.5', '2.9', '3.1', '3.6'],
      'tanstack-query': ['4.0', '4.0', '4.0', '4.0'],
    })
  })

  it('has no value when no factor is enabled', () => {
    for (const row of boardOf(400, 1, []).rows) {
      expect(scaleScoresOf(row)).toEqual([null, null, null, null])
    }
  })

  it('takes the worst severity for a scale where every run timed out', () => {
    const { scenario, resultsByScale } = passScenarioLike({ userCount: 400, cpuSlowdown: 1 })
    const results = withTimedOutCell(resultsByScale, 2, 'jotai')
    const board = buildScoreboard(
      results,
      scenario,
      scoringRules.defaultFactors,
      technologies,
      scoringRules,
    )
    const jotai = board.rows.find((row) => row.technology === 'jotai')
    expect(jotai?.cells[1]?.state).toBe('timedOut')
    expect(jotai === undefined ? null : scaleScoresOf(jotai)[1]?.value).toBe(maxSeverity)
  })
})
