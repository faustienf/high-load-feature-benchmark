import { describe, expect, it } from 'vitest'
import { pickDetailsRun } from '../../analysis/detailsRun.ts'
import { passScenarioLike } from '../../analysis/testing/goldenCases.ts'
import { recomputeTotalsOf } from '../../analysis/workPerEvent.ts'
import type { RunSummary } from '../../results/passTypes.ts'
import { ratioText } from '../sections/heatmap/factorAmounts.ts'
import { legacyPassId, ranEarlierPorts } from './legacyPass.ts'
import type { ExtraBreakdown } from './recomputeNotes.ts'
import {
  breakdownAddsUp,
  breakdownRatioOf,
  extraBreakdowns,
  extraCauses,
  guardCallsOf,
  hasFixedInputs,
  isWorkedOutRun,
  narrowedSelectEstimates,
  shareOfReference,
  workedOutReference,
  workedOutRun,
} from './recomputeNotes.ts'

const { scenario, resultsByScale } = passScenarioLike(workedOutRun)

function summaryAt(technology: string, scale = 1): RunSummary {
  const cell = resultsByScale[scale]?.[technology]
  const summary = cell === undefined ? null : (pickDetailsRun(cell)?.details?.summary ?? null)
  if (summary === null) throw new Error(`no details run for ${technology} at scale ${scale}`)
  return summary
}

function totalsAt(technology: string, scale = 1) {
  return recomputeTotalsOf(summaryAt(technology, scale))
}

const zustand = extraBreakdowns['zustand']

function printedHundredths(share: number) {
  return Math.round(Number(share.toFixed(2)) * 100)
}

function printedPartsAddUp(breakdown: ExtraBreakdown) {
  const parts = extraCauses.map((cause) => printedHundredths(shareOfReference(breakdown[cause])))
  const total = Number(ratioText(breakdownRatioOf(breakdown)).slice(1))
  return parts.reduce((sum, part) => sum + part, 100) === Math.round(total * 100)
}

describe('the pass the notes describe', () => {
  it('is the legacy pass alone, so a new pass shows no legacy notes', () => {
    expect(ranEarlierPorts(legacyPassId)).toBe(true)
    expect(ranEarlierPorts('legacy-poc')).toBe(true)
    expect(ranEarlierPorts('harness-1')).toBe(false)
  })
})

describe('the worked-out run', () => {
  it('is the 400-user pass at CPU ×1 and shares one reference across libraries', () => {
    expect(isWorkedOutRun(scenario)).toBe(true)
    expect(isWorkedOutRun({ userCount: 400, cpuSlowdown: 4 })).toBe(false)
    for (const technology of ['reatom', 'zustand', 'xstate', 'tanstack-query']) {
      expect(totalsAt(technology).reference).toBe(workedOutReference)
    }
  })
})

describe('the breakdowns of the selector-based libraries', () => {
  it('add up to the measured recomputes at every scale', () => {
    for (const [technology, breakdown] of Object.entries(extraBreakdowns)) {
      for (const scale of [1, 2, 3, 4]) {
        expect(breakdownRatioOf(breakdown)).toBe(totalsAt(technology, scale).ratio)
      }
    }
    expect(zustand === undefined ? null : ratioText(breakdownRatioOf(zustand))).toBe('×2.82')
  })

  it('give xstate the zustand profile without the extra calls by React', () => {
    expect(extraBreakdowns['xstate']).toEqual({ ...zustand, reactRechecks: 0 })
  })

  it('ties each cause to the counts it comes from', () => {
    const xstate = totalsAt('xstate')
    const boardEvents = summaryAt('zustand').delivery.deliveredBoardEvents
    expect(zustand?.duplicateSubscriber).toBe(boardEvents)
    expect(zustand?.noInputMemo).toBe(xstate.actual - xstate.reference - boardEvents)
    expect(zustand?.reactRechecks).toBe(totalsAt('zustand').actual - xstate.actual)
  })

  it('prints each cause as a share of the reference', () => {
    const shares = Object.values(zustand ?? {}).map((calls) => shareOfReference(calls).toFixed(2))
    expect(shares).toEqual(['0.27', '0.87', '0.68'])
  })

  it('claims an exact sum only where the printed parts add up to the printed total', () => {
    for (const breakdown of Object.values(extraBreakdowns)) {
      expect(breakdownAddsUp(breakdown)).toBe(printedPartsAddUp(breakdown))
    }
    expect(zustand === undefined ? null : breakdownAddsUp(zustand)).toBe(true)
    const xstate = extraBreakdowns['xstate']
    expect(xstate === undefined ? null : breakdownAddsUp(xstate)).toBe(false)
  })
})

describe('the tanstack query estimate', () => {
  it('stays below the measured count, which is an upper bound', () => {
    const estimate = narrowedSelectEstimates['tanstack-query'] ?? Number.NaN
    expect(estimate).toBeLessThan(totalsAt('tanstack-query').actual)
    expect(ratioText(shareOfReference(estimate))).toBe('×1.37')
  })
})

function guardCallsAt(technology: string) {
  return guardCallsOf(technology, summaryAt(technology))
}

describe('guard calls of top users', () => {
  it('counts the calls made while the leaderboard is closed against all extra calls', () => {
    expect(guardCallsAt('redux')).toEqual({ closedLeaderboard: 4145, extra: 4170 })
    expect(guardCallsAt('nanostores')).toEqual({ closedLeaderboard: 4145, extra: 4185 })
    expect(guardCallsAt('tanstack-query')).toEqual({ closedLeaderboard: 4145, extra: 33149 })
  })

  it('finds none for libraries that track what they read', () => {
    expect(guardCallsAt('reatom')).toBeNull()
    expect(guardCallsAt('jotai')).toBeNull()
  })

  it('leaves selector-based libraries to their breakdown', () => {
    expect(hasFixedInputs('zustand')).toBe(false)
    expect(hasFixedInputs('xstate')).toBe(false)
    expect(guardCallsAt('zustand')).toBeNull()
    expect(guardCallsAt('xstate')).toBeNull()
  })
})
