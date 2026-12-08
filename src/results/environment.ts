import type { PassEnvironment, Viewport } from './passTypes.ts'

export const benchChromeFlags = [
  '--js-flags=--expose-gc',
  '--enable-precise-memory-info',
  '--disable-background-timer-throttling',
  '--disable-renderer-backgrounding',
  '--disable-backgrounding-occluded-windows',
] as const

export const headlessFlag = '--headless'

export const knownChromeFlags: readonly string[] = [...benchChromeFlags, headlessFlag]

export const cpuRatioTolerance = 0.25

export const benchViewport: Readonly<Viewport> = { width: 1040, height: 760 }

export const browserTextPattern = /^[A-Z][A-Za-z]*(?: [A-Z][A-Za-z]*)* \d+(?:\.\d+){0,3}$/

const unknownMachine = 'Processor and memory not readable'
const timerDecimals = 10_000

export function isCpuRatioAccepted(requested: number, measured: number) {
  return Number.isFinite(measured) && Math.abs(measured / requested - 1) <= cpuRatioTolerance
}

export function machineTextOf(environment: PassEnvironment): string {
  if ('machine' in environment) return environment.machine
  const parts = [
    environment.cpuModel,
    environment.memoryGb === null ? null : `${environment.memoryGb} GB`,
  ].filter((part) => part !== null)
  return parts.length === 0 ? unknownMachine : parts.join(', ')
}

function medianOf(values: readonly number[]) {
  const ordered = values.toSorted((left, right) => left - right)
  const middle = Math.floor(ordered.length / 2)
  if (ordered.length === 0) return null
  const upper = ordered[middle] ?? 0
  return ordered.length % 2 === 1 ? upper : ((ordered[middle - 1] ?? upper) + upper) / 2
}

export function timerResolutionMsOf(readings: readonly number[]): number | null {
  let smallest = Number.POSITIVE_INFINITY
  for (let index = 1; index < readings.length; index += 1) {
    const step = (readings[index] ?? 0) - (readings[index - 1] ?? 0)
    if (step > 0 && step < smallest) smallest = step
  }
  return Number.isFinite(smallest) ? Math.round(smallest * timerDecimals) / timerDecimals : null
}

export function frameRateHzOf(frameTimes: readonly number[]): number | null {
  const intervals: number[] = []
  for (let index = 1; index < frameTimes.length; index += 1) {
    const interval = (frameTimes[index] ?? 0) - (frameTimes[index - 1] ?? 0)
    if (interval > 0) intervals.push(interval)
  }
  const median = medianOf(intervals)
  return median === null ? null : Math.round(1000 / median)
}

export function medianRatioOf(slowMs: readonly number[], fastMs: readonly number[]) {
  const slow = medianOf(slowMs)
  const fast = medianOf(fastMs)
  if (slow === null || fast === null || fast <= 0) return null
  return Math.round((slow / fast) * 100) / 100
}
