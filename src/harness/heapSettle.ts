import type { RunnerHost } from './host.ts'
import { bytesPerMebibyte } from './rounding.ts'

export type HeapSettleResult = {
  heapMb: number | null
  frameHeapMb: number | null
  isCapped: boolean
  elapsedMs: number
}

export const heapSettleTiming = {
  macrotasksFirst: 2,
  pollEveryMs: 200,
  capMs: 3000,
  withoutHeapMs: 500,
} as const

const steadyBelowBytes = 0.1 * bytesPerMebibyte
const releasedAtLeastBytes = 5 * bytesPerMebibyte

export function collectHeapBytes(host: RunnerHost): number | null {
  const { collectGarbage, readHeapBytes } = host
  if (collectGarbage === null) return null
  collectGarbage()
  return readHeapBytes === null ? null : readHeapBytes()
}

function inMebibytes(bytes: number | null) {
  return bytes === null ? null : bytes / bytesPerMebibyte
}

function hasSettled(frameHeapBytes: number | null, earlier: number | null, latest: number) {
  if (frameHeapBytes !== null) return frameHeapBytes - latest >= releasedAtLeastBytes
  return earlier !== null && earlier - latest < steadyBelowBytes
}

export function settleHeap(input: {
  host: RunnerHost
  frameHeapBytes: number | null
  onSettled(result: HeapSettleResult): void
}): () => void {
  const { host, frameHeapBytes } = input
  const beganAt = host.now()
  let pendingTimer: number | null = null

  function later(delayMs: number, step: () => void) {
    pendingTimer = host.setTimer(() => {
      pendingTimer = null
      step()
    }, delayMs)
  }

  function report(heapBytes: number | null, isCapped: boolean) {
    input.onSettled({
      heapMb: inMebibytes(heapBytes),
      frameHeapMb: inMebibytes(frameHeapBytes),
      isCapped,
      elapsedMs: host.now() - beganAt,
    })
  }

  function poll(earlier: number | null) {
    const latest = collectHeapBytes(host)
    if (latest === null) {
      later(heapSettleTiming.withoutHeapMs, () => report(null, false))
    } else if (hasSettled(frameHeapBytes, earlier, latest)) {
      report(latest, false)
    } else if (host.now() - beganAt >= heapSettleTiming.capMs) {
      report(latest, true)
    } else {
      later(heapSettleTiming.pollEveryMs, () => poll(latest))
    }
  }

  function yieldTasks(left: number) {
    if (left === 0) poll(null)
    else later(0, () => yieldTasks(left - 1))
  }

  yieldTasks(heapSettleTiming.macrotasksFirst)

  return () => {
    if (pendingTimer !== null) host.clearTimer(pendingTimer)
    pendingTimer = null
  }
}
