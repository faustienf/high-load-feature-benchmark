import { getAppSize } from '../../core/appLoad.ts'
import type { ComponentKind, DerivedName } from '../../core/types.ts'
import type {
  ActualVsReference,
  CountTotals,
  RenderCounts,
  RunEnvironment,
  RunSummary,
} from '../../results/passTypes.ts'
import type { MountReading } from '../mount.ts'
import { toHundredth, toTenth } from '../rounding.ts'
import { meanEventTimeMs } from './costs.ts'
import type { CostBuckets, CostWindow } from './costs.ts'
import type { MismatchLog } from './finalChecks.ts'
import { summarizeLatencies } from './latency.ts'
import type { RunPacing } from './pacing.ts'

export type HarnessSummary = RunSummary & {
  unattributedCommits: number
  pacing: RunPacing
  hasDeadline: boolean
}

export type RunStatus = 'done' | 'failed'

export function runStatusOf(summary: HarnessSummary): RunStatus {
  const { delivered, scheduled } = summary.delivery
  const isClean = summary.mismatchCount === 0 && summary.unattributedCommits === 0
  return delivered >= scheduled && isClean ? 'done' : 'failed'
}

export type SummaryInput = {
  totals: CountTotals
  renders: Record<ComponentKind, RenderCounts>
  recomputes: Record<DerivedName, ActualVsReference>
  sideEffectReference: number
  delivery: RunSummary['delivery']
  spentMs: number
  probedEvents: number
  peakLoadPercent: number
  costWindow: CostWindow
  buckets: CostBuckets
  mount: MountReading | null
  rawDeriveMs: number
  scale: number
  mismatches: MismatchLog
  rawMaxLagMs: number
  latencies: readonly number[]
  environment: RunEnvironment
  unattributedCommits: number
  pacing: RunPacing
  hasDeadline: boolean
}

function reportedMount(mount: MountReading | null, isPreciseMemoryInfo: boolean) {
  if (mount === null || isPreciseMemoryInfo) return mount
  return { timeMs: mount.timeMs, heapMb: null }
}

export function assembleSummary(input: SummaryInput): HarnessSummary {
  const { buckets, costWindow, delivery, environment } = input
  const isCostWindowDelivered = delivery.delivered >= costWindow.eventsInside
  return {
    totals: input.totals,
    renders: input.renders,
    recomputes: input.recomputes,
    sideEffects: { actual: input.totals.sideEffects, reference: input.sideEffectReference },
    delivery,
    mainThread: {
      eventTimeMs:
        input.probedEvents === 0 ? null : toHundredth(input.spentMs / input.probedEvents),
      peakLoadPercent: input.peakLoadPercent,
    },
    eventCost: {
      windowMs: costWindow.windowMs,
      boardEventTimeMs: isCostWindowDelivered ? meanEventTimeMs(buckets.board) : null,
      appEventTimeMs: isCostWindowDelivered ? meanEventTimeMs(buckets.app) : null,
      filterSortEventTimeMs: meanEventTimeMs(buckets.filterSort),
    },
    mount: reportedMount(input.mount, environment.isPreciseMemoryInfo),
    deriveMs: toTenth(input.rawDeriveMs),
    app: getAppSize(input.scale),
    mismatches: input.mismatches.kept(),
    mismatchCount: input.mismatches.count(),
    maxLagMs: Math.round(input.rawMaxLagMs),
    uiLatencyMs: summarizeLatencies(input.latencies),
    environment,
    unattributedCommits: input.unattributedCommits,
    pacing: input.pacing,
    hasDeadline: input.hasDeadline,
  }
}
