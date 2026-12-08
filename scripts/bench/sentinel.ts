import { isCpuRatioAccepted, medianRatioOf } from '../../src/results/environment.ts'

export type SentinelReading = { elapsedMs: number; checksum: number }

export type SentinelVerdict = { ratio: number | null; isAccepted: boolean }

export const sentinelTargetMs = 40
export const sentinelReadingsPerCheck = 5
const firstIterations = 1 << 20
const mostIterations = 1 << 30

export function sentinelLoop(iterations: number): SentinelReading {
  let hash = 2166136261
  const startedAt = performance.now()
  for (let index = 0; index < iterations; index += 1) {
    hash = Math.imul(hash ^ index, 16777619)
  }
  return { elapsedMs: performance.now() - startedAt, checksum: hash >>> 0 }
}

export async function calibrateIterations(
  measure: (iterations: number) => Promise<number>,
  targetMs = sentinelTargetMs,
): Promise<number> {
  let iterations = firstIterations
  while (iterations < mostIterations && (await measure(iterations)) < targetMs) iterations *= 2
  return iterations
}

export function judgeSentinel(
  requested: number,
  baselineMs: readonly number[],
  slowedMs: readonly number[],
): SentinelVerdict {
  const ratio = medianRatioOf(slowedMs, baselineMs)
  return { ratio, isAccepted: ratio !== null && isCpuRatioAccepted(requested, ratio) }
}
