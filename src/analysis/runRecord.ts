import { wholeSecondsOf } from '../core/scenario.ts'
import { runSummaryOf } from '../results/passBuilder.ts'
import type { PassScenario, RunResult, RunSample, RunSummary } from '../results/passTypes.ts'
import { scenarioKeyOf } from '../results/scenarioList.ts'

export const endLoadWindowSeconds = 5

export function endLoadPercentOf(samples: readonly RunSample[], durationMs: number) {
  const scheduleSeconds = wholeSecondsOf(durationMs)
  const windowSeconds = Math.min(endLoadWindowSeconds, scheduleSeconds)
  const endWindow = samples.slice(scheduleSeconds - windowSeconds, scheduleSeconds)
  if (windowSeconds === 0 || endWindow.length < windowSeconds) return null
  let loadSum = 0
  for (const sample of endWindow) loadSum += sample.loadPercent
  return Math.round((loadSum / windowSeconds) * 10) / 10
}

function keptSampleFields(sample: RunSample): RunSample {
  const { events, eventTimeMs, loadPercent, backlog, uiLatencyMs } = sample
  return { events, eventTimeMs, loadPercent, backlog, uiLatencyMs }
}

export function toRunResult(
  summary: RunSummary,
  samples: readonly RunSample[],
  durationMs: number,
  measuredAt: string,
): RunResult {
  const kept = samples.map(keptSampleFields)
  const { eventCost, delivery, mount, uiLatencyMs, environment } = summary
  return {
    boardEventTimeMs: eventCost.boardEventTimeMs,
    appEventTimeMs: eventCost.appEventTimeMs,
    filterSortEventTimeMs: eventCost.filterSortEventTimeMs,
    endLoadPercent: endLoadPercentOf(kept, durationMs),
    mountTimeMs: mount?.timeMs ?? null,
    mountHeapMb: mount?.heapMb ?? null,
    deriveMs: summary.deriveMs,
    delivered: delivery.delivered,
    scheduled: delivery.scheduled,
    uiLatencyP95Ms: uiLatencyMs?.p95 ?? null,
    mismatchCount: summary.mismatchCount,
    mismatches: summary.mismatches,
    wasHidden: environment.wasHidden,
    measuredAt,
    details: { samples: kept, summary: runSummaryOf(summary) },
  }
}

export function toMeasuredRun(
  summary: RunSummary,
  samples: readonly RunSample[],
  played: PassScenario,
  measuredAt: string,
): RunResult {
  return {
    ...toRunResult(summary, samples, played.durationMs, measuredAt),
    scenarioKey: scenarioKeyOf(played),
  }
}

export function harnessFailureOf({ unattributedCommits }: { unattributedCommits: number }) {
  if (unattributedCommits === 0) return null
  return `${unattributedCommits} ${unattributedCommits === 1 ? 'commit' : 'commits'} outside any delivered event (unattributed): the run is not counted`
}
