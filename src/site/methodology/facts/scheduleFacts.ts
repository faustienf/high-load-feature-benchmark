import { requestDurationMs } from '../../../core/appLoad.ts'
import { computePresenceCounts } from '../../../core/derive.ts'
import { filterCycle } from '../../../core/events.ts'
import { appSeed, boardSeed, createRandom } from '../../../core/random.ts'
import { checkpointDelayMs } from '../../../core/schedule.ts'
import { defaultScenario, millisecondsPerSecond, wholeSecondsOf } from '../../../core/scenario.ts'
import { createInitialState } from '../../../core/state.ts'
import { appStreams, createTicks } from '../../../core/ticks.ts'
import type { StreamName, Tick } from '../../../core/ticks.ts'
import type { EventType, Filter, PresenceCounts, Scenario } from '../../../core/types.ts'
import { periodicStream } from './streamPeriods.ts'

export { periodMsOf } from './streamPeriods.ts'

export type EventGroup = 'score' | 'board' | 'feature'

export const eventGroups: readonly EventGroup[] = ['score', 'board', 'feature']

export type GroupCounts = Readonly<Record<EventGroup, number>> & { total: number }

export type SecondCounts = GroupCounts & { second: number }

export type RunEventCounts = GroupCounts & {
  byType: Readonly<Record<EventType, number>>
  requestsInFlightAtEnd: number
}

export type StreamPace = { perSecond: number; growsWithScale: boolean }

export type FilterPhase = { startMs: number; endMs: number; filter: Filter }

export function scenarioAt(scale: number, base: Scenario = defaultScenario): Scenario {
  return { ...base, scale }
}

const tickCache = new Map<string, readonly Tick[]>()

function ticksOf(scenario: Scenario): readonly Tick[] {
  const key = JSON.stringify(scenario)
  const known = tickCache.get(key)
  if (known !== undefined) return known
  const ticks = createTicks(scenario)
  tickCache.set(key, ticks)
  return ticks
}

function groupOf(stream: StreamName): EventGroup {
  if (stream === 'score') return 'score'
  return appStreams.has(stream) ? 'feature' : 'board'
}

function completesBy(tick: Tick, durationMs: number) {
  return tick.stream === 'requestStart' && tick.atMs + requestDurationMs <= durationMs
}

function emptyGroups() {
  return { score: 0, board: 0, feature: 0, total: 0 }
}

function emptyTypeCounts(): Record<EventType, number> {
  return {
    score: 0,
    presence: 0,
    follow: 0,
    filter: 0,
    sort: 0,
    select: 0,
    leaderboard: 0,
    clock: 0,
    unread: 0,
    featureCounter: 0,
    requestStart: 0,
    requestDone: 0,
  }
}

export function eventCountsOf(scenario: Scenario): RunEventCounts {
  const groups = emptyGroups()
  const byType = emptyTypeCounts()
  for (const tick of ticksOf(scenario)) {
    groups[groupOf(tick.stream)] += 1
    byType[tick.stream] += 1
    if (completesBy(tick, scenario.durationMs)) {
      groups.feature += 1
      byType.requestDone += 1
    }
  }
  groups.total = groups.score + groups.board + groups.feature
  return { ...groups, byType, requestsInFlightAtEnd: byType.requestStart - byType.requestDone }
}

export function eventCountsAt(scale: number): RunEventCounts {
  return eventCountsOf(scenarioAt(scale))
}

function secondIndexOf(atMs: number, seconds: number) {
  return Math.min(Math.floor(atMs / millisecondsPerSecond), seconds - 1)
}

const secondsCache = new Map<string, readonly SecondCounts[]>()

export function eventsPerSecondOf(scenario: Scenario): readonly SecondCounts[] {
  const key = JSON.stringify(scenario)
  const known = secondsCache.get(key)
  if (known !== undefined) return known
  const seconds = wholeSecondsOf(scenario.durationMs)
  const buckets = Array.from({ length: seconds }, (_, second) => ({ second, ...emptyGroups() }))
  const add = (atMs: number, group: EventGroup) => {
    const bucket = buckets[secondIndexOf(atMs, seconds)]
    if (bucket === undefined) return
    bucket[group] += 1
    bucket.total += 1
  }
  for (const tick of ticksOf(scenario)) {
    add(tick.atMs, groupOf(tick.stream))
    if (completesBy(tick, scenario.durationMs)) add(tick.atMs + requestDurationMs, 'feature')
  }
  secondsCache.set(key, buckets)
  return buckets
}

export function eventsPerSecondAt(scale: number): readonly SecondCounts[] {
  return eventsPerSecondOf(scenarioAt(scale))
}

function lastEventAtMs(scenario: Scenario) {
  let last = 0
  for (const tick of ticksOf(scenario)) {
    const doneAt = tick.atMs + requestDurationMs
    last = Math.max(last, tick.atMs, completesBy(tick, scenario.durationMs) ? doneAt : 0)
  }
  return last
}

function isViewChange(stream: StreamName) {
  return stream === 'filter' || stream === 'sort'
}

export function checkpointTimesMs(scenario: Scenario): number[] {
  const lastAt = lastEventAtMs(scenario)
  const times = ticksOf(scenario)
    .filter((tick) => isViewChange(tick.stream))
    .map((tick) => tick.atMs + checkpointDelayMs)
    .filter((atMs) => atMs <= lastAt)
  return [...new Set(times)].sort((left, right) => left - right)
}

export function paceOf(stream: Exclude<StreamName, 'score'>): StreamPace {
  const periodic = periodicStream(stream)
  if (periodic === undefined) return { perSecond: 0, growsWithScale: false }
  const atOne = periodic.periodMs(1)
  return {
    perSecond: millisecondsPerSecond / atOne,
    growsWithScale: periodic.periodMs(2) !== atOne,
  }
}

export function initialStateOf(userCount: number) {
  return createInitialState(createRandom(boardSeed), createRandom(appSeed), {
    userCount,
    scale: 1,
  })
}

export function initialPresenceOf(userCount: number): PresenceCounts {
  return computePresenceCounts(initialStateOf(userCount).users)
}

export function filterPhasesOf(scenario: Scenario): FilterPhase[] {
  const initial = initialStateOf(1).filter
  const changes = ticksOf(scenario)
    .filter((tick) => tick.stream === 'filter' && tick.atMs < scenario.durationMs)
    .map((tick, index) => ({
      atMs: tick.atMs,
      filter: filterCycle[index % filterCycle.length] ?? initial,
    }))
  const starts = [{ atMs: 0, filter: initial }, ...changes]
  return starts.map((start, index) => ({
    startMs: start.atMs,
    endMs: starts[index + 1]?.atMs ?? scenario.durationMs,
    filter: start.filter,
  }))
}

export function filterAtMs(phases: readonly FilterPhase[], atMs: number) {
  return phases.find((phase) => atMs >= phase.startMs && atMs < phase.endMs) ?? phases.at(-1)
}
