import { millisecondsPerSecond, wholeSecondsOf } from '../core/scenario.ts'
import type { PassScenario, RunSample, ScaleCell } from '../results/passTypes.ts'
import { pickDetailsRun } from './detailsRun.ts'

export type SampleReader = (sample: RunSample) => number | null

export type DetailsRunPosition = {
  number: number
  count: number
}

export function scheduleSecondsOf({ durationMs }: Pick<PassScenario, 'durationMs'>) {
  return wholeSecondsOf(durationMs)
}

export function scoreRateAtSecond(
  { durationMs, startScoreRate, endScoreRate }: PassScenario,
  second: number,
) {
  const seconds = durationMs / millisecondsPerSecond
  return startScoreRate + ((endScoreRate - startScoreRate) * second) / seconds
}

export function secondCountOf(
  sampleLists: readonly (readonly RunSample[])[],
  scheduleSeconds: number,
) {
  return Math.max(scheduleSeconds, ...sampleLists.map((samples) => samples.length))
}

export function catchUpSecondsOf(samples: readonly RunSample[], scheduleSeconds: number) {
  return Math.max(0, samples.length - scheduleSeconds)
}

export function eventWeightedMeanMs(samples: readonly RunSample[]): number | null {
  let weightedSum = 0
  let events = 0
  for (const sample of samples) {
    if (sample.eventTimeMs === null) continue
    weightedSum += sample.eventTimeMs * sample.events
    events += sample.events
  }
  return events === 0 ? null : weightedSum / events
}

export function peakOf(samples: readonly RunSample[], read: SampleReader): number | null {
  const readings = samples.flatMap((sample) => {
    const reading = read(sample)
    return reading === null ? [] : [reading]
  })
  return readings.length === 0 ? null : Math.max(...readings)
}

export function detailsRunPosition(cell: ScaleCell): DetailsRunPosition | null {
  const run = pickDetailsRun(cell)
  if (run === null || run.details === null) return null
  return { number: cell.runs.indexOf(run) + 1, count: cell.runs.length }
}
