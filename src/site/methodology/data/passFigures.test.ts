import { describe, expect, it } from 'vitest'
import { scaleScoreOf } from '../../../analysis/scaleScore.ts'
import { buildScoreboard, formatScore } from '../../../analysis/scoreboard.ts'
import { scoringRules } from '../../../analysis/scoringRules.ts'
import { recomputeTotalsOf } from '../../../analysis/workPerEvent.ts'
import { derivedNames } from '../../../core/types.ts'
import { fixedRatioText } from '../../format/numberText.ts'
import { backlogOf } from './lostEvents.ts'
import {
  countChangeText,
  highestRatioTechnologyOf,
  largestCountOf,
  recomputeRatioFormatOf,
  summaryOf,
} from './recomputeCounts.ts'
import {
  lanesOf,
  noiseOf,
  ratioAxisOf,
  spreadBarText,
  spreadFormatOf,
  spreadRowsAt,
  withLanes,
} from './runSpread.ts'
import { legacyScenarioAt } from './testing/legacyScenarios.ts'
import { widestGapOf } from './twoJudgements.ts'
import { tellingCellOf } from './walkthrough.ts'

const fullSpeed = legacyScenarioAt(1)

const slowed = legacyScenarioAt(4)

function roundedPercent(value: number | null) {
  return value === null ? null : Math.round(value)
}

describe('run spread', () => {
  it('states the noise of the legacy pass at each CPU', () => {
    const atFullSpeed = noiseOf(fullSpeed)
    const atSlowed = noiseOf(slowed)
    expect(atFullSpeed).toMatchObject({ firstFastest: 14, cells: 28, allCells: 28 })
    expect(atSlowed).toMatchObject({ firstFastest: 21, cells: 25, allCells: 28 })
    expect(atFullSpeed === null ? null : fixedRatioText(atFullSpeed.medianRatio)).toBe('×1.14')
    expect(atFullSpeed === null ? null : fixedRatioText(atFullSpeed.worstRatio)).toBe('×1.39')
    expect(atSlowed === null ? null : fixedRatioText(atSlowed.medianRatio)).toBe('×1.39')
    expect(atSlowed === null ? null : fixedRatioText(atSlowed.worstRatio)).toBe('×2.94')
    expect(atFullSpeed === null ? null : fixedRatioText(atFullSpeed.lowestRatio)).toBe('×1.04')
  })

  it('draws the median cell where it sits between the calmest and the noisiest one', () => {
    const facts = { firstFastest: 0, cells: 3, allCells: 3 }
    const barOf = (lowestRatio: number, medianRatio: number, worstRatio: number) =>
      spreadBarText({ ...facts, lowestRatio, medianRatio, worstRatio })
    expect(barOf(1, 1.25, 2)).toBe('├──●──────┤')
    expect(barOf(1, 2, 2)).toBe('├────────●┤')
    expect(barOf(1.2, 1.2, 1.2)).toBe('├────●────┤')
  })

  it('plots every run against its library’s fastest run and marks the details run', () => {
    const rows = spreadRowsAt(fullSpeed, fullSpeed.technologies, 1)
    expect(rows.map((row) => row.technology)).toEqual(fullSpeed.technologies)
    for (const row of rows) {
      expect(Math.min(...row.runs.map((run) => run.ratio))).toBe(1)
      expect(row.runs.filter((run) => run.isDetails)).toHaveLength(1)
      const details = row.runs.find((run) => run.isDetails)
      expect(details?.eventTimeMs).toBe(row.medianMs)
    }
    const reatom = rows.find((row) => row.technology === 'reatom')
    expect(reatom?.runs.map((run) => run.eventTimeMs)).toEqual([0.7, 0.76, 0.72])
    expect(reatom === undefined ? null : fixedRatioText(reatom.spread)).toBe('×1.09')
  })

  it('prints the spread of every library in one format, whatever the library filter shows', () => {
    const format = spreadFormatOf(fullSpeed, 1)
    const shown = spreadRowsAt(fullSpeed, ['reatom'], 1)
    expect(shown.map((row) => format(row.spread))).toEqual(['×1.09'])
    const texts = spreadRowsAt(fullSpeed, fullSpeed.technologies, 1).map((row) =>
      format(row.spread),
    )
    expect(texts.every((text) => /^×\d+\.\d{2}$/.test(text))).toBe(true)
  })

  it('fits the ratio axis to the widest row', () => {
    expect(ratioAxisOf(1.312)).toEqual({ min: 1, max: 1.4, ticks: [1, 1.1, 1.2, 1.3, 1.4] })
    expect(ratioAxisOf(2.939)).toEqual({ min: 1, max: 3, ticks: [1, 1.5, 2, 2.5, 3] })
  })

  it('lifts runs that would overlap onto another lane', () => {
    expect(lanesOf([0, 0, 0.3], 0.06)).toEqual([0, 1, 0])
    expect(lanesOf([0.5, 0.52, 0.54, 0.9], 0.06)).toEqual([0, 1, 2, 0])
    const rows = spreadRowsAt(fullSpeed, fullSpeed.technologies, 1)
    const laned = withLanes(rows, ratioAxisOf(1.312), 0.06)
    const nanostores = laned.find((row) => row.technology === 'nanostores')
    expect(nanostores?.runs.map((run) => run.lane)).toEqual([0, 1, 0])
    expect(nanostores?.laneCount).toBe(2)
  })
})

describe('lost events', () => {
  it('reads the delivered share of the details run and the median lost events', () => {
    const backlog = backlogOf(slowed, 'reatom', 1)
    expect(roundedPercent(backlog === null ? null : backlog.deliveredShare * 100)).toBe(79)
    expect(roundedPercent(backlog?.medianLostPercent ?? null)).toBe(21)
    expect(backlog?.scheduled.at(-1)).toBe(11614)
    expect(backlog?.delivered.length).toBe(backlog?.scheduled.length)
  })

  it('shows every event delivered at full speed', () => {
    const backlog = backlogOf(fullSpeed, 'reatom', 1)
    expect(backlog?.deliveredShare).toBe(1)
    expect(backlog?.medianLostPercent).toBe(0)
  })

  it('ends on the count of the run and never delivers more than was scheduled', () => {
    for (const data of [fullSpeed, slowed]) {
      for (const technology of data.technologies) {
        const backlog = backlogOf(data, technology, 1)
        expect(backlog?.delivered.at(-1)).toBe(backlog?.run.delivered)
        const waiting = backlog?.scheduled.map(
          (scheduled, second) => scheduled - (backlog.delivered[second] ?? 0),
        )
        expect(Math.min(...(waiting ?? [-1]))).toBeGreaterThanOrEqual(0)
      }
    }
  })
})

describe('two judgments', () => {
  function pickedBlock(
    data: typeof fullSpeed,
    factor: 'load' | 'uiLatency',
    limitIsMilder: boolean,
  ) {
    const example = widestGapOf(data, factor, limitIsMilder)
    if (example === null) return null
    return {
      technology: example.technology,
      scale: example.scale,
      startSecond: example.block.startSecond,
      severities: example.reading.judgements.map((judgement) => judgement.severity.toFixed(2)),
    }
  }

  it('picks the load blocks where the limit and the ratio differ most', () => {
    expect(pickedBlock(fullSpeed, 'load', true)).toEqual({
      technology: 'tanstack-query',
      scale: 1,
      startSecond: 0,
      severities: ['0.68', '2.77'],
    })
    expect(pickedBlock(slowed, 'load', false)).toEqual({
      technology: 'jotai',
      scale: 3,
      startSecond: 27,
      severities: ['4.00', '0.92'],
    })
  })

  it('picks the latency blocks where the limit and the ratio differ most', () => {
    expect(pickedBlock(fullSpeed, 'uiLatency', true)).toEqual({
      technology: 'redux',
      scale: 1,
      startSecond: 27,
      severities: ['0.00', '4.00'],
    })
    expect(pickedBlock(slowed, 'uiLatency', false)).toEqual({
      technology: 'reatom',
      scale: 1,
      startSecond: 18,
      severities: ['4.00', '0.00'],
    })
  })
})

describe('recompute bars', () => {
  function totalsOf(technology: string) {
    const summary = summaryOf(fullSpeed, technology, 1)
    return summary === null ? null : recomputeTotalsOf(summary)
  }

  it('reads the recompute counts of the details run', () => {
    expect(totalsOf('redux')).toMatchObject({ actual: 38175, reference: 34005 })
    expect(totalsOf('zustand')).toMatchObject({ actual: 95788, reference: 34005 })
    expect(totalsOf('reatom')?.actual).toBe(totalsOf('reatom')?.reference)
    expect(largestCountOf(fullSpeed, fullSpeed.technologies, 1)).toBe(25694)
  })

  it('opens on the library with the highest total ratio, not one where nothing differs', () => {
    expect(highestRatioTechnologyOf(fullSpeed, fullSpeed.technologies, 1)).toBe('zustand')
    expect(highestRatioTechnologyOf(fullSpeed, ['reatom', 'redux', 'xstate'], 1)).toBe('xstate')
    expect(highestRatioTechnologyOf(fullSpeed, ['jotai', 'reatom'], 1)).toBe('jotai')
    expect(highestRatioTechnologyOf(fullSpeed, [], 1)).toBe('')
  })

  it('labels each count against its reference', () => {
    const ratioText = recomputeRatioFormatOf(fullSpeed, 1)
    const zustand = totalsOf('zustand')
    expect(zustand === null ? null : countChangeText(zustand, ratioText)).toBe('×2.82')
    const nanostores = summaryOf(fullSpeed, 'nanostores', 1)
    expect(nanostores?.recomputes.selectedDetails).toEqual({ actual: 72, reference: 57 })
    expect(
      nanostores === null
        ? null
        : countChangeText(nanostores.recomputes.selectedDetails, ratioText),
    ).toBe('×1.26')
    expect(
      nanostores === null ? null : countChangeText(nanostores.recomputes.visibleIds, ratioText),
    ).toBe('+25')
    expect(countChangeText({ actual: 22842, reference: 142 }, fixedRatioText)).toBe('×161')
    expect(countChangeText({ actual: 90, reference: 100 }, fixedRatioText)).toBe('×0.90')
    expect(countChangeText({ actual: 280, reference: 100 }, fixedRatioText)).toBe('×2.80')
    expect(countChangeText({ actual: 999, reference: 1000 }, fixedRatioText)).toBe('−1')
    expect(countChangeText({ actual: 199, reference: 200 }, fixedRatioText)).toBe('−1')
    expect(countChangeText({ actual: 201, reference: 200 }, fixedRatioText)).toBe('×1.01')
    expect(countChangeText({ actual: 57, reference: 57 }, fixedRatioText)).toBe('=')
    expect(countChangeText({ actual: 3, reference: 0 }, fixedRatioText)).toBe('no reference')
  })

  it('prints every ratio of a list in one format, chosen from every library of the pass', () => {
    const ratioText = recomputeRatioFormatOf(fullSpeed, 1)
    const zustand = summaryOf(fullSpeed, 'zustand', 1)
    const texts =
      zustand === null
        ? []
        : derivedNames.map((name) => countChangeText(zustand.recomputes[name], ratioText))
    expect(texts).toEqual(['×2.72', '×2.80', '×1.11', '×3.07', '×2.17', '×10.64', '×161.05'])
  })
})

describe('score walkthrough', () => {
  it('opens on the cell where per-block factors change the verdict most', () => {
    expect(tellingCellOf([fullSpeed, slowed])).toEqual({ technology: 'redux', scale: 2, cpu: 1 })
  })

  it('adds up to the Score that At a glance shows', () => {
    for (const data of [fullSpeed, slowed]) {
      const board = buildScoreboard(
        data.results,
        data.scenario,
        scoringRules.defaultFactors,
        data.technologies,
        scoringRules,
      )
      for (const [rowIndex, row] of data.scoreboard.rows.entries()) {
        const scaleScores = row.cells.flatMap((cell) => {
          const score = cell === null ? null : scaleScoreOf(cell)
          return score === null ? [] : [score]
        })
        const seconds = scaleScores.reduce((sum, score) => sum + score.scoredSeconds, 0)
        const weighted = scaleScores.reduce(
          (sum, score) => sum + score.value * score.scoredSeconds,
          0,
        )
        expect(weighted / seconds).toBeCloseTo(board.rows[rowIndex]?.score?.value ?? Number.NaN, 12)
      }
    }
    const printed = Object.fromEntries(
      fullSpeed.scoreboard.rows.map((row) => [
        row.technology,
        row.score === null ? null : formatScore(row.score),
      ]),
    )
    expect(printed).toMatchObject({ reatom: '0.8', redux: '3.7' })
  })
})
