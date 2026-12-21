import { describe, expect, it } from 'vitest'
import scheduleGolden from '../../../../test/golden/schedule.json' with { type: 'json' }
import { trustedHeapReadings } from '../../../analysis/cellStats.ts'
import { endLoadPercentOf } from '../../../analysis/runRecord.ts'
import { blockScheduleOf, blockSeconds } from '../../../analysis/scoreboard.ts'
import { defaultScenario } from '../../../core/scenario.ts'
import type { Scenario } from '../../../core/types.ts'
import { costWindowLimitMs } from '../../../harness/runner/costs.ts'
import {
  checkpointPauseMs as runnerCheckpointPauseMs,
  lateLimitMs,
} from '../../../harness/runner/pacing.ts'
import type { RunSample } from '../../../results/passTypes.ts'
import { publishedScenarioSet } from '../../../results/scenarioSet.ts'
import {
  checkpointPauseMs,
  deadlineAfterScheduleMs,
  emulatedCpuSlowdown,
  endLoadWindowSeconds,
  eventTimeWindowMs,
  heapTolerance,
} from './harnessFacts.ts'
import {
  checkpointTimesMs,
  eventCountsOf,
  eventsPerSecondOf,
  filterPhasesOf,
  initialPresenceOf,
  paceOf,
} from './scheduleFacts.ts'

type GoldenCase = {
  scenario: Scenario
  totalEvents: number
  boardEvents: number
  appEvents: number
  eventCountsByType: Record<string, number>
  requestsInFlightAtEnd: number
  checkpoints: { atMs: number }[]
}

const goldenCases: readonly GoldenCase[] = scheduleGolden.cases

function caseName({ scenario }: GoldenCase) {
  return `${scenario.userCount} users, scale ${scenario.scale}`
}

describe('schedule facts', () => {
  it.each(goldenCases.map((golden) => [caseName(golden), golden] as const))(
    'counts the same events as the schedule for %s',
    (_, golden) => {
      const counts = eventCountsOf(golden.scenario)
      expect(counts.byType).toEqual(golden.eventCountsByType)
      expect(counts.total).toBe(golden.totalEvents)
      expect(counts.score + counts.board).toBe(golden.boardEvents)
      expect(counts.feature).toBe(golden.appEvents)
      expect(counts.requestsInFlightAtEnd).toBe(golden.requestsInFlightAtEnd)
    },
  )

  it.each(goldenCases.map((golden) => [caseName(golden), golden] as const))(
    'finds the schedule checkpoints for %s',
    (_, golden) => {
      expect(checkpointTimesMs(golden.scenario)).toEqual(golden.checkpoints.map((c) => c.atMs))
    },
  )

  it('spreads every event of a run over its seconds', () => {
    for (const golden of goldenCases) {
      const seconds = eventsPerSecondOf(golden.scenario)
      const total = seconds.reduce((sum, second) => sum + second.total, 0)
      expect(total).toBe(golden.totalEvents)
    }
  })

  it('ramps score events from the start rate towards the end rate', () => {
    const seconds = eventsPerSecondOf(defaultScenario)
    expect(seconds[0]?.score).toBeLessThan(defaultScenario.startScoreRate * 1.2)
    expect(seconds.at(-1)?.score).toBeGreaterThan(defaultScenario.endScoreRate * 0.9)
  })

  it('reads the pace of fixed streams', () => {
    expect(paceOf('unread')).toEqual({ perSecond: 20, growsWithScale: false })
    expect(paceOf('featureCounter')).toEqual({ perSecond: 75, growsWithScale: true })
  })

  it('splits the run into the filter phases of the cycle', () => {
    const phases = filterPhasesOf(defaultScenario)
    expect(phases.map((phase) => phase.startMs)).toEqual([0, 5000, 10000, 15000, 20000, 25000])
    expect(phases.at(-1)?.filter).toEqual({
      presence: 'available',
      minScore: 200,
      isFollowedOnly: false,
    })
  })

  it('draws the same users as the schedule', () => {
    expect(initialPresenceOf(defaultScenario.userCount)).toEqual({
      available: 218,
      away: 45,
      offline: 137,
    })
  })
})

function samplesLoadedAtEnd(loadedSeconds: number, totalSeconds: number): RunSample[] {
  return Array.from({ length: totalSeconds }, (_, second) => ({
    events: 0,
    eventTimeMs: null,
    loadPercent: second >= totalSeconds - loadedSeconds ? 100 : 0,
    backlog: 0,
    uiLatencyMs: null,
  }))
}

describe('harness facts the page states', () => {
  it('match the window of the end-of-ramp load', () => {
    const seconds = 30
    const durationMs = seconds * 1000
    expect(endLoadPercentOf(samplesLoadedAtEnd(endLoadWindowSeconds, seconds), durationMs)).toBe(
      100,
    )
    expect(
      endLoadPercentOf(samplesLoadedAtEnd(endLoadWindowSeconds - 1, seconds), durationMs),
    ).toBeLessThan(100)
  })

  it('match the length of a heatmap block', () => {
    for (let seconds = 1; seconds <= 12; seconds += 1) {
      expect(blockScheduleOf(seconds * 1000).blockCount).toBe(Math.ceil(seconds / blockSeconds))
    }
  })

  it('match the runner and the published scenario set', () => {
    expect([deadlineAfterScheduleMs, checkpointPauseMs, eventTimeWindowMs]).toEqual([
      lateLimitMs,
      runnerCheckpointPauseMs,
      costWindowLimitMs,
    ])
    const slowdowns = publishedScenarioSet.map(({ scenario }) => scenario.cpuSlowdown)
    expect(Math.max(...slowdowns)).toBe(emulatedCpuSlowdown)
  })

  it('match the heap reading filter', () => {
    for (const largest of [5, 40]) {
      const tolerance = Math.max(
        heapTolerance.minMb,
        (largest * heapTolerance.percentOfLargest) / 100,
      )
      const readings = [largest, largest - tolerance, largest - tolerance - 0.1]
      expect(trustedHeapReadings(readings)).toEqual(readings.slice(0, 2))
    }
  })
})
