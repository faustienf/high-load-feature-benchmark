import { collectHeapBytes } from './heapSettle.ts'
import type { RunnerHost } from './host.ts'
import { bytesPerMebibyte, toTenth } from './rounding.ts'

export type MountReading = { timeMs: number; heapMb: number | null }

export type MountWindow = {
  markStart(): void
  take(): MountReading | null
  startPrecisionProbe(): void
  takeIsPrecise(): boolean
}

export const exactReadWindowMs = 40
export const precisionReadGapMs = 1
export const precisionRetryMs = 100
export const precisionBallastLength = 4096
const readingsPerVerdict = 3

type OpenWindow = { openedAt: number; heapBytesAtOpen: number | null }

type HeapReading = { atMs: number; bytes: number }

type PrecisionVerdict = 'exact' | 'stale' | 'unknown'

function retainedMebibytes(before: number | null, after: number | null) {
  if (before === null || after === null || before === after) return null
  return toTenth((after - before) / bytesPerMebibyte)
}

function newBallast(): readonly number[] {
  return Array.from({ length: precisionBallastLength }, () => 0)
}

function verdictOf(readings: readonly HeapReading[]): PrecisionVerdict {
  const first = readings[0]
  const last = readings.at(-1)
  if (first === undefined || last === undefined) return 'unknown'
  if (last.atMs - first.atMs >= exactReadWindowMs) return 'unknown'
  const movesEveryRead = readings.every(
    (reading, index) => index === 0 || reading.bytes !== readings[index - 1]?.bytes,
  )
  return movesEveryRead ? 'exact' : 'stale'
}

export function createMountWindow(host: RunnerHost): MountWindow {
  let open: OpenWindow | null = null
  let isMeasured = false
  let verdict: PrecisionVerdict = 'unknown'
  let pendingTimer: number | null = null
  let ballast: (readonly number[])[] = []

  function readHeapNow() {
    return host.readHeapBytes === null ? null : host.readHeapBytes()
  }

  function later(step: () => void, delayMs: number) {
    pendingTimer = host.setTimer(() => {
      pendingTimer = null
      step()
    }, delayMs)
  }

  function readInto(readings: readonly HeapReading[]) {
    const bytes = readHeapNow()
    if (bytes === null) return null
    ballast.push(newBallast())
    return [...readings, { atMs: host.now(), bytes }]
  }

  function probeStep(readings: readonly HeapReading[]) {
    const next = readInto(readings)
    if (next === null) return
    if (next.length < readingsPerVerdict) {
      later(() => probeStep(next), precisionReadGapMs)
      return
    }
    ballast = []
    verdict = verdictOf(next)
    if (verdict === 'unknown') later(() => probeStep([]), precisionRetryMs)
  }

  return {
    markStart() {
      if (isMeasured) return
      const heapBytesAtOpen = collectHeapBytes(host)
      open = { heapBytesAtOpen, openedAt: host.now() }
    },
    take() {
      if (open === null) return null
      const { openedAt, heapBytesAtOpen } = open
      const elapsedMs = host.now() - openedAt
      open = null
      isMeasured = true
      const heapBytesAtClose = collectHeapBytes(host)
      return {
        timeMs: toTenth(elapsedMs),
        heapMb: retainedMebibytes(heapBytesAtOpen, heapBytesAtClose),
      }
    },
    startPrecisionProbe() {
      verdict = 'unknown'
      probeStep([])
    },
    takeIsPrecise() {
      if (pendingTimer !== null) host.clearTimer(pendingTimer)
      pendingTimer = null
      ballast = []
      const isExact = verdict === 'exact'
      verdict = 'unknown'
      return isExact
    },
  }
}
