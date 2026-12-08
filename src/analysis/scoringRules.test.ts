import { describe, expect, it } from 'vitest'
import type { ResultsByScale } from '../results/passTypes.ts'
import type { Baseline, ScoreCell, Scoreboard } from './scoreboard.ts'
import { buildScoreboard, judgeReading } from './scoreboard.ts'
import { scoringRules } from './scoringRules.ts'
import type { CurrentFactor } from './scoringRules.ts'
import { maxSeverity } from './severity.ts'
import { fourFactorPreview } from './testing/calibrationPreviews.ts'
import { passScenarioLike, technologies } from './testing/goldenCases.ts'

const rules = scoringRules.factorRules

function lowest(value: number): Baseline {
  return { kind: 'fastest', technology: 'other', value }
}

function judgeLatency(value: number, best: number | null, cpuSlowdown: number) {
  const peer = best === null ? null : lowest(best)
  const reading = judgeReading(rules.uiLatency, { value, peer, reference: null }, cpuSlowdown)
  if (reading === null) throw new Error('a latency reading has a value')
  return reading
}

function boardOf(
  userCount: number,
  cpuSlowdown: number,
  edit: (results: ResultsByScale) => ResultsByScale = (results) => results,
  factors: readonly CurrentFactor[] = scoringRules.defaultFactors,
) {
  const { scenario, resultsByScale } = passScenarioLike({ userCount, cpuSlowdown })
  return buildScoreboard(edit(resultsByScale), scenario, factors, technologies, scoringRules)
}

function previewBoardOf(cpuSlowdown: number) {
  return boardOf(400, cpuSlowdown, undefined, fourFactorPreview)
}

function cellOf(board: Scoreboard, technology: string, scale: number): ScoreCell {
  const row = board.rows.find((each) => each.technology === technology)
  const cell = row?.cells[board.scales.indexOf(scale)] ?? null
  if (cell === null) throw new Error(`no cell for ${technology} at scale ${scale}`)
  return cell
}

function overallScores(board: Scoreboard) {
  return Object.fromEntries(
    board.rows.map(({ technology, score }) => [technology, score?.value.toFixed(2) ?? null]),
  )
}

describe('load and UI latency against the limit and the best in the block', () => {
  it('counts the ratio to the best when it is milder than the limit', () => {
    const reading = judgeLatency(300, 100, 1)
    const [limit, versusBest] = reading.judgements
    expect(limit?.severity).toBeCloseTo(2 + Math.log(3) / Math.log(5), 12)
    expect(versusBest?.judgedValue).toBe(3)
    expect(versusBest?.severity).toBeCloseTo(2 + Math.log(1.2) / Math.log(1.6), 12)
    expect(reading.counted).toBe(versusBest)
    expect(reading.severity).toBe(versusBest?.severity)
  })

  it('counts the limit when it is milder than the ratio to the best', () => {
    const reading = judgeLatency(40, 10, 1)
    const [limit, versusBest] = reading.judgements
    expect(versusBest?.severity).toBe(3)
    expect(reading.counted).toBe(limit)
    expect(reading.severity).toBeCloseTo(1 + Math.log(40 / 33) / Math.log(100 / 33), 12)
  })

  it('scores the best library in a block 0, however slow the block is', () => {
    expect(judgeLatency(1500, 1500, 1).severity).toBe(0)
  })

  it('uses the limit alone when no other library has a value in the block', () => {
    const reading = judgeLatency(300, null, 1)
    expect(reading.judgements).toHaveLength(1)
    expect(reading.counted?.baseline).toBeNull()
  })

  it('needs two libraries with a value in the column before it compares with the best', () => {
    const { scenario, resultsByScale } = passScenarioLike({ userCount: 400, cpuSlowdown: 1 })
    const firstBlockFor = (shown: readonly string[]) =>
      buildScoreboard(resultsByScale, scenario, scoringRules.defaultFactors, shown, scoringRules)
        .rows[0]?.cells[0]?.blocks[0]
    const alone = firstBlockFor(['reatom'])
    expect(alone?.readings.load?.judgements.map((judgement) => judgement.baseline)).toEqual([null])
    expect(alone?.readings.uiLatency?.judgements).toHaveLength(1)
    expect(alone?.readings.eventTime?.severity).toBeNull()
    const pair = firstBlockFor(['reatom', 'jotai'])
    expect(pair?.readings.load?.judgements).toHaveLength(2)
    expect(pair?.readings.eventTime?.baseline).toMatchObject({ kind: 'fastest' })
  })

  it('reads the same latency against limits four times higher at CPU ×4', () => {
    const atBaseSpeed = judgeLatency(300, null, 1)
    const slowed = judgeLatency(300, null, 4)
    expect(slowed.counted?.scale.anchors).toEqual([64, 132, 400, 2000, 8000])
    expect(slowed.severity).toBeCloseTo(1 + Math.log(300 / 132) / Math.log(400 / 132), 12)
    expect(judgeLatency(300 * 4, null, 4).severity).toBeCloseTo(atBaseSpeed.severity ?? -1, 12)
  })

  it('keeps the load limits at CPU ×4', () => {
    const input = { value: 50, peer: null, reference: null }
    expect(judgeReading(rules.load, input, 4)?.severity).toBe(2)
    expect(judgeReading(rules.load, input, 1)?.severity).toBe(2)
  })

  it('compares with the lowest positive value of all libraries in the same block', () => {
    const board = boardOf(400, 4)
    for (const [scaleIndex, scale] of board.scales.entries()) {
      for (const blockIndex of board.rows[0]?.cells[scaleIndex]?.blocks.keys() ?? []) {
        for (const factor of ['load', 'uiLatency'] as const) {
          const values = board.rows.flatMap((row) => {
            const value = row.cells[scaleIndex]?.blocks[blockIndex]?.readings[factor]?.value
            return value === undefined ? [] : [value]
          })
          const best = Math.min(...values.filter((value) => value > 0))
          for (const row of board.rows) {
            const reading = cellOf(board, row.technology, scale).blocks[blockIndex]?.readings[
              factor
            ]
            if (reading === null || reading === undefined) continue
            expect(reading.baseline?.value).toBe(best)
            const severities = reading.judgements.map((judgement) => judgement.severity)
            expect(reading.severity).toBe(Math.min(...severities))
          }
        }
      }
    }
  })
})

describe('lost events', () => {
  it('is 100% minus the median delivered share, the same in every block of the cell', () => {
    const cell = cellOf(boardOf(400, 1), 'redux', 4)
    const lost = 100 - (cell.stats?.deliveredPercent.median ?? 100)
    const readings = cell.blocks.map((block) => block.readings.lostEvents)
    expect(lost).toBeGreaterThan(50)
    for (const reading of readings) {
      expect(reading?.value).toBe(lost)
      expect(reading?.severity).toBeCloseTo(3 + (lost - 50) / 25, 12)
    }
  })

  it('is 0 for a library that delivered every event', () => {
    const cell = cellOf(boardOf(400, 1), 'nanostores', 4)
    expect(cell.blocks.map((block) => block.readings.lostEvents?.severity)).toEqual(
      cell.blocks.map(() => 0),
    )
  })

  it('leaves a scale with only hidden runs without a Score', () => {
    const board = boardOf(400, 1, (results) => ({
      ...results,
      2: {
        ...results[2],
        jotai: {
          runs: (results[2]?.['jotai']?.runs ?? []).map((run) => ({ ...run, wasHidden: true })),
          failedRuns: 0,
        },
      },
    }))
    const cell = cellOf(board, 'jotai', 2)
    expect(cell.state).toBe('hidden')
    expect(cell.blocks.every((block) => block.severity === null)).toBe(true)
  })

  it('still counts a scale where every run timed out as the worst', () => {
    const board = boardOf(400, 1, (results) => ({
      ...results,
      2: { ...results[2], jotai: { runs: [], failedRuns: 3 } },
    }))
    const cell = cellOf(board, 'jotai', 2)
    expect(cell.blocks.every((block) => block.severity === maxSeverity)).toBe(true)
  })
})

describe('the recalibrated Score at 400 users', () => {
  it('spreads the libraries out at CPU ×1 with the default factors', () => {
    expect(overallScores(boardOf(400, 1))).toEqual({
      reatom: '0.84',
      redux: '3.71',
      jotai: '0.85',
      nanostores: '0.83',
      zustand: '1.55',
      xstate: '0.71',
      'tanstack-query': '3.58',
    })
  })

  it('spreads the libraries out at CPU ×4 with the default factors', () => {
    expect(overallScores(boardOf(400, 4))).toEqual({
      reatom: '2.76',
      redux: '4.00',
      jotai: '3.14',
      nanostores: '2.30',
      zustand: '3.47',
      xstate: '3.04',
      'tanstack-query': '4.00',
    })
  })

  it('keeps the four-factor preview at CPU ×1', () => {
    expect(overallScores(previewBoardOf(1))).toEqual({
      reatom: '0.15',
      redux: '3.71',
      jotai: '0.85',
      nanostores: '0.02',
      zustand: '1.55',
      xstate: '0.71',
      'tanstack-query': '3.00',
    })
  })

  it('keeps the four-factor preview at CPU ×4', () => {
    expect(overallScores(previewBoardOf(4))).toEqual({
      reatom: '2.76',
      redux: '4.00',
      jotai: '3.14',
      nanostores: '2.30',
      zustand: '3.47',
      xstate: '3.04',
      'tanstack-query': '4.00',
    })
  })
})
