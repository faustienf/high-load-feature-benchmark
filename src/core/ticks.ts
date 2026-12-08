import { appRatesPerScale } from './appLoad.ts'
import { millisecondsPerSecond } from './scenario.ts'
import type { Scenario } from './types.ts'

export type StreamName =
  | 'score'
  | 'presence'
  | 'follow'
  | 'unread'
  | 'clock'
  | 'select'
  | 'filter'
  | 'sort'
  | 'leaderboard'
  | 'featureCounter'
  | 'requestStart'

export type Tick = {
  atMs: number
  stream: StreamName
  rank: number
}

export const appStreams: ReadonlySet<StreamName> = new Set(['featureCounter', 'requestStart'])

export type PeriodicStream = {
  stream: StreamName
  periodMs: (scale: number) => number
}

function timesPerSecond(rate: number) {
  return () => millisecondsPerSecond / rate
}

function timesPerSecondPerScale(rate: number) {
  return (scale: number) => millisecondsPerSecond / (rate * scale)
}

function everyMs(periodMs: number) {
  return () => periodMs
}

export const periodicStreams: readonly PeriodicStream[] = [
  { stream: 'presence', periodMs: timesPerSecond(4) },
  { stream: 'follow', periodMs: timesPerSecond(1) },
  { stream: 'unread', periodMs: timesPerSecond(20) },
  { stream: 'clock', periodMs: everyMs(1000) },
  { stream: 'select', periodMs: everyMs(1500) },
  { stream: 'filter', periodMs: everyMs(5000) },
  { stream: 'sort', periodMs: everyMs(6000) },
  { stream: 'leaderboard', periodMs: everyMs(4000) },
  { stream: 'featureCounter', periodMs: timesPerSecondPerScale(appRatesPerScale.featureCounter) },
  { stream: 'requestStart', periodMs: timesPerSecondPerScale(appRatesPerScale.requestStart) },
]

function scoreRateAt(scenario: Scenario, atMs: number) {
  const { startScoreRate, endScoreRate, durationMs } = scenario
  return startScoreRate + ((endScoreRate - startScoreRate) * atMs) / durationMs
}

function nextScoreTickAfter(scenario: Scenario, atMs: number) {
  return atMs + millisecondsPerSecond / scoreRateAt(scenario, atMs)
}

function createScoreTickTimes(scenario: Scenario): number[] {
  const times: number[] = []
  for (
    let atMs = nextScoreTickAfter(scenario, 0);
    atMs < scenario.durationMs;
    atMs = nextScoreTickAfter(scenario, atMs)
  ) {
    times.push(atMs)
  }
  return times
}

function createPeriodicTickTimes(periodMs: number, durationMs: number): number[] {
  const count = Math.floor(durationMs / periodMs)
  return Array.from({ length: count }, (_, index) => (index + 1) * periodMs)
}

function listStreamTimes(scenario: Scenario) {
  const periodic = periodicStreams.map(({ stream, periodMs }) => ({
    stream,
    times: createPeriodicTickTimes(periodMs(scenario.scale), scenario.durationMs),
  }))
  return [{ stream: 'score' as const, times: createScoreTickTimes(scenario) }, ...periodic]
}

function byTimeThenRank(left: Tick, right: Tick) {
  return left.atMs - right.atMs || left.rank - right.rank
}

export function createTicks(scenario: Scenario): Tick[] {
  const ticks = listStreamTimes(scenario).flatMap(({ stream, times }, rank) =>
    times.map((atMs) => ({ atMs, stream, rank })),
  )
  return ticks.sort(byTimeThenRank)
}

export function countBoardTicks(scenario: Scenario) {
  return createTicks(scenario).filter(({ stream }) => !appStreams.has(stream)).length
}
