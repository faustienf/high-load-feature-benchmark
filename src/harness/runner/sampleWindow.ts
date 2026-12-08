import type { CountTotals } from '../../results/passTypes.ts'
import { toHundredth, toTenth } from '../rounding.ts'

export const sampleIntervalMs = 1000

export type LiveSample = {
  second: number
  elapsedMs: number
  loadPercent: number
  eventTimeMs: number | null
  uiLatencyMs: number | null
  lagMs: number
  backlog: number
  renders: number
  wastedRenders: number
  mounts: number
  recomputes: number
  events: number
  sideEffects: number
}

export type SampleWindow = {
  openedAt: number
  finishedPausesMs: number
  worstLagMs: number
  worstUiLatencyMs: number | null
  spentMs: number
  probedEvents: number
}

export function openSampleWindow(openedAt: number): SampleWindow {
  return {
    openedAt,
    finishedPausesMs: 0,
    worstLagMs: 0,
    worstUiLatencyMs: null,
    spentMs: 0,
    probedEvents: 0,
  }
}

export function pausedInsideMs(span: SampleWindow, frameAt: number, pausedSinceMs: number | null) {
  const ongoing = pausedSinceMs === null ? 0 : frameAt - Math.max(pausedSinceMs, span.openedAt)
  return span.finishedPausesMs + ongoing
}

export function activeSpanMs(span: SampleWindow, frameAt: number, pausedSinceMs: number | null) {
  const paused = pausedInsideMs(span, frameAt, pausedSinceMs)
  return Math.max(1, frameAt - span.openedAt - paused)
}

export function loadPercentOf(span: SampleWindow, spanMs: number) {
  const busyShare = span.spentMs / spanMs
  return toTenth(Math.min(100, busyShare * 100))
}

export function meanWindowEventTimeMs(span: SampleWindow) {
  return span.probedEvents === 0 ? null : toHundredth(span.spentMs / span.probedEvents)
}

function ratePerSecond(delta: number, spanMs: number) {
  return Math.round((delta * sampleIntervalMs) / spanMs)
}

export type CountRates = Pick<
  LiveSample,
  'events' | 'sideEffects' | 'mounts' | 'renders' | 'wastedRenders' | 'recomputes'
>

export function countRates(now: CountTotals, before: CountTotals, spanMs: number): CountRates {
  return {
    events: ratePerSecond(now.events - before.events, spanMs),
    sideEffects: ratePerSecond(now.sideEffects - before.sideEffects, spanMs),
    mounts: ratePerSecond(now.mounts - before.mounts, spanMs),
    renders: ratePerSecond(now.renders - before.renders, spanMs),
    wastedRenders: ratePerSecond(now.wastedRenders - before.wastedRenders, spanMs),
    recomputes: ratePerSecond(now.recomputes - before.recomputes, spanMs),
  }
}
