import { describe, expect, it } from 'vitest'
import { applyEvent } from '../../core/state.ts'
import { createSeededState } from '../../core/testing/seededState.ts'
import type { BenchEvent, ScheduledEvent } from '../../core/types.ts'
import { countEventsDueBy, measureBacklog } from './backlog.ts'
import {
  chargeBucket,
  chargeDeferredDeltas,
  costOwnerOf,
  createCostBuckets,
  meanEventTimeMs,
  measureCostWindow,
} from './costs.ts'
import { createMismatchLog, endStateOf, listNeverRecomputed } from './finalChecks.ts'
import { readUnreadCount, summarizeLatencies, unreadShownAtMs } from './latency.ts'
import { decideDelivery, delayUntil, isRunOver, timerDelayOf } from './pacing.ts'
import type { DeliveryInput } from './pacing.ts'
import { activeSpanMs, countRates, loadPercentOf, openSampleWindow } from './sampleWindow.ts'

function at(atMs: number, event: BenchEvent = { type: 'score', id: 0, delta: 1 }): ScheduledEvent {
  return { atMs, event, touches: [] }
}

describe('cost classes', () => {
  const windowMs = 5000

  it('puts filter and sort into their own class for the whole run', () => {
    const filter: BenchEvent = {
      type: 'filter',
      filter: { presence: 'all', minScore: 0, isFollowedOnly: false },
    }
    expect(costOwnerOf(at(100, filter), windowMs)).toBe('filterSort')
    expect(costOwnerOf(at(25_000, { type: 'sort', sort: 'name' }), windowMs)).toBe('filterSort')
  })

  it('splits app and board events inside the window and drops them after it', () => {
    const appEvent: BenchEvent = { type: 'featureCounter', id: 2, delta: 1 }
    expect(costOwnerOf(at(4999.9, appEvent), windowMs)).toBe('app')
    expect(costOwnerOf(at(4999.9), windowMs)).toBe('board')
    expect(costOwnerOf(at(5000, appEvent), windowMs)).toBeNull()
    expect(costOwnerOf(at(5000), windowMs)).toBeNull()
  })

  it('shortens the window to the run and counts the events strictly inside it', () => {
    const events = [at(0), at(2999.5), at(3000), at(4999), at(5000)]
    expect(measureCostWindow(events, 3000)).toEqual({ windowMs: 3000, eventsInside: 2 })
    expect(measureCostWindow(events, 30_000)).toEqual({ windowMs: 5000, eventsInside: 4 })
  })

  it('means a bucket to a hundredth and leaves an empty one out', () => {
    const buckets = createCostBuckets()
    chargeBucket(buckets.board, 0.5, 1)
    chargeBucket(buckets.board, 0.125, 2)
    chargeDeferredDeltas(
      buckets,
      { board: 1, app: 3, filterSort: 0 },
      { board: 0.5, app: 1, filterSort: 0 },
    )
    expect(meanEventTimeMs(buckets.board)).toBe(0.38)
    expect(buckets.app).toEqual({ events: 0, timeMs: 2 })
    expect(meanEventTimeMs(buckets.app)).toBeNull()
  })
})

describe('backlog', () => {
  const events = [at(0), at(10), at(10), at(20)]

  it('counts the events due by a time, inclusive', () => {
    expect(countEventsDueBy([], 100)).toBe(0)
    expect(countEventsDueBy(events, -1)).toBe(0)
    expect(countEventsDueBy(events, 0)).toBe(1)
    expect(countEventsDueBy(events, 10)).toBe(3)
    expect(countEventsDueBy(events, 19.99)).toBe(3)
    expect(countEventsDueBy(events, 20)).toBe(4)
  })

  it('subtracts delivered events and the held one during a pause, never below zero', () => {
    const base = { events, scheduleStartMs: 1000, pausedSinceMs: null, nowMs: 1015 }
    expect(measureBacklog({ ...base, deliveredCount: 1 })).toBe(2)
    expect(measureBacklog({ ...base, pausedSinceMs: 1010, deliveredCount: 1 })).toBe(1)
    expect(measureBacklog({ ...base, deliveredCount: 4 })).toBe(0)
    expect(measureBacklog({ ...base, scheduleStartMs: null, deliveredCount: 0 })).toBe(0)
  })
})

describe('ui latency', () => {
  it('reads the unread count of a badge view', () => {
    expect(readUnreadCount({ unread: 3 })).toBe(3)
    expect(readUnreadCount({ unread: '3' })).toBeNull()
    expect(readUnreadCount(null)).toBeNull()
  })

  it('finds when the shown unread count arrived', () => {
    const initialState = { ...createSeededState(10), unread: 2 }
    const schedule = { unreadAtMs: [50, 100, 150], initialState }
    expect(unreadShownAtMs(schedule, 3)).toBe(50)
    expect(unreadShownAtMs(schedule, 5)).toBe(150)
    expect(unreadShownAtMs(schedule, 2)).toBeUndefined()
    expect(unreadShownAtMs(schedule, 6)).toBeUndefined()
  })

  it('takes percentiles at floor(n × p), capped at the last value', () => {
    expect(summarizeLatencies([])).toBeNull()
    expect(summarizeLatencies([4.4])).toEqual({ p50: 4, p95: 4, max: 4 })
    const twenty = Array.from({ length: 20 }, (_, index) => 20 - index + 0.5)
    expect(summarizeLatencies(twenty)).toEqual({ p50: 12, p95: 21, max: 21 })
  })
})

describe('sample window', () => {
  it('excludes finished and ongoing pauses, counting a pause only from the window start', () => {
    const span = { ...openSampleWindow(1000), finishedPausesMs: 100 }
    expect(activeSpanMs(span, 2000, null)).toBe(900)
    expect(activeSpanMs(span, 2000, 1800)).toBe(700)
    expect(activeSpanMs(span, 2000, 900)).toBe(1)
  })

  it('caps the load at 100 % and rounds to a tenth', () => {
    expect(loadPercentOf({ ...openSampleWindow(0), spentMs: 123.44 }, 1000)).toBe(12.3)
    expect(loadPercentOf({ ...openSampleWindow(0), spentMs: 1500 }, 1000)).toBe(100)
  })

  it('turns count deltas into per-second rates over the active span', () => {
    const before = {
      events: 10,
      sideEffects: 0,
      mounts: 0,
      renders: 5,
      wastedRenders: 0,
      recomputes: 1,
    }
    const now = {
      events: 110,
      sideEffects: 3,
      mounts: 1,
      renders: 205,
      wastedRenders: 0,
      recomputes: 2,
    }
    expect(countRates(now, before, 500)).toEqual({
      events: 200,
      sideEffects: 6,
      mounts: 2,
      renders: 400,
      wastedRenders: 0,
      recomputes: 2,
    })
  })
})

describe('pacing', () => {
  const input: DeliveryInput = {
    pacing: 'realtime',
    hasDeadline: true,
    nowMs: 1000,
    scheduleStartMs: 0,
    durationMs: 30_000,
    next: at(1000.5),
    isCheckpointDue: false,
  }

  it('cuts off only with a deadline and only past the late limit', () => {
    expect(decideDelivery({ ...input, nowMs: 35_000, next: at(30_000) }).kind).toBe('deliver')
    expect(decideDelivery({ ...input, nowMs: 35_000.5 }).kind).toBe('cutOff')
    expect(decideDelivery({ ...input, nowMs: 35_000.5, hasDeadline: false }).kind).toBe('deliver')
  })

  it('pauses at a checkpoint before checking the lag', () => {
    expect(decideDelivery({ ...input, isCheckpointDue: true }).kind).toBe('pause')
  })

  it('waits for an early event in realtime and delivers it at once in drain', () => {
    expect(decideDelivery({ ...input, next: at(1002.5) })).toEqual({ kind: 'wait', delayMs: 2.5 })
    expect(decideDelivery(input)).toEqual({ kind: 'deliver', lagMs: -0.5 })
    expect(decideDelivery({ ...input, pacing: 'drain', next: at(1002.5) })).toEqual({
      kind: 'deliver',
      lagMs: -2.5,
    })
  })

  it('rounds timer delays up and posts at once when due', () => {
    expect(delayUntil(100, at(50), 140)).toBe(10)
    expect(timerDelayOf(10.2)).toBe(11)
    expect(timerDelayOf(0)).toBeNull()
    expect(timerDelayOf(-3)).toBeNull()
  })

  it('ends a realtime run once the stream is over and every second was sampled', () => {
    const end = {
      pacing: 'realtime' as const,
      isCutOff: false,
      isFailed: false,
      deliveredCount: 10,
      eventCount: 10,
      samplesTaken: 7,
      durationMs: 8000,
    }
    expect(isRunOver(end)).toBe(false)
    expect(isRunOver({ ...end, samplesTaken: 8 })).toBe(true)
    expect(isRunOver({ ...end, samplesTaken: 8, deliveredCount: 9 })).toBe(false)
    expect(isRunOver({ ...end, samplesTaken: 8, deliveredCount: 9, isFailed: true })).toBe(true)
    expect(isRunOver({ ...end, pacing: 'drain', samplesTaken: 0 })).toBe(true)
  })
})

describe('final checks', () => {
  it('keeps the first 100 mismatches and counts all of them', () => {
    const log = createMismatchLog()
    log.add(Array.from({ length: 150 }, (_, index) => `m${index}`))
    log.add(['late'])
    expect(log.count()).toBe(151)
    expect(log.kept()).toHaveLength(100)
    expect(log.kept().at(-1)).toBe('m99')
  })

  it('validates the final state when everything was delivered, else a replay', () => {
    const initialState = createSeededState(10)
    const arrival: BenchEvent = { type: 'unread', delta: 1 }
    const events = [at(0, arrival), at(50, arrival)]
    const finalState = applyEvent(applyEvent(initialState, arrival), arrival)
    const schedule = { initialState, finalState, events }
    expect(endStateOf(schedule, 2)).toEqual({ state: finalState, point: { kind: 'final' } })
    expect(endStateOf(schedule, 2).state).toBe(finalState)
    const replay = endStateOf(schedule, 1)
    expect(replay.point).toEqual({ kind: 'replay', delivered: 1 })
    expect(replay.state).toEqual({ ...initialState, unread: 1 })
  })

  it('names derived values that were expected but never recomputed', () => {
    const none = { actual: 0, reference: 0 }
    const messages = listNeverRecomputed({
      visibleIds: { actual: 0, reference: 3 },
      visibleStats: { actual: 2, reference: 2 },
      presenceCounts: none,
      totalScore: none,
      topIds: none,
      followedOnline: { actual: 0, reference: 1 },
      selectedDetails: none,
    })
    expect(messages).toHaveLength(2)
    expect(messages[0]).toMatch(/^visibleIds /)
  })
})
