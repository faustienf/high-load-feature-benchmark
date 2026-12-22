import { expect, it } from 'vitest'
import { endLoadPercentOf, endLoadWindowSeconds } from '../../../analysis/runRecord.ts'
import { millisecondsPerSecond } from '../../../core/scenario.ts'
import type { RunSample } from '../../../results/passTypes.ts'
import { endLoadWindowText } from './endLoadWindow.ts'

const nbsp = ' '

function samplesLoadedBetween(startSecond: number, endSecond: number, seconds: number) {
  return Array.from({ length: seconds }, (_, second): RunSample => ({
    events: 0,
    eventTimeMs: null,
    loadPercent: second >= startSecond && second < endSecond ? 100 : 0,
    backlog: 0,
    uiLatencyMs: null,
  }))
}

it('names the seconds the end load averages', () => {
  const durationMs = 30 * millisecondsPerSecond
  expect(endLoadWindowText(durationMs)).toBe(`25–30${nbsp}s`)
  expect(endLoadPercentOf(samplesLoadedBetween(25, 30, 30), durationMs)).toBe(100)
  expect(endLoadPercentOf(samplesLoadedBetween(0, 25, 30), durationMs)).toBe(0)
})

it('names the whole ramp when it is shorter than the window', () => {
  const seconds = endLoadWindowSeconds - 2
  expect(endLoadWindowText(seconds * millisecondsPerSecond)).toBe(`0–${seconds}${nbsp}s`)
})
