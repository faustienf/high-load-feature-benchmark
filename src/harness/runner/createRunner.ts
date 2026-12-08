import type { BenchEvent, ComponentKind, Scenario, Schedule, State } from '../../core/types.ts'
import type { CountTotals, RunEnvironment } from '../../results/passTypes.ts'
import type { CostOwner, DeferredTotals } from '../deferred.ts'
import type { RunnerHost } from '../host.ts'
import type { Measure, MountReading } from '../measure.ts'
import {
  chargeBucket,
  chargeDeferredDeltas,
  costOwnerOf,
  createCostBuckets,
  isAppEventType,
  measureCostWindow,
} from './costs.ts'
import { measureBacklog } from './backlog.ts'
import {
  checkSideEffects,
  createMismatchLog,
  describeDispatchFailure,
  endStateOf,
  listNeverRecomputed,
} from './finalChecks.ts'
import type { ValidationPoint } from './finalChecks.ts'
import { readUnreadCount, unreadShownAtMs } from './latency.ts'
import {
  checkpointPauseMs,
  decideDelivery,
  delayUntil,
  finishDelayMs,
  isRunOver,
  timerDelayOf,
} from './pacing.ts'
import type { RunPacing } from './pacing.ts'
import {
  activeSpanMs,
  countRates,
  loadPercentOf,
  meanWindowEventTimeMs,
  openSampleWindow,
  sampleIntervalMs,
} from './sampleWindow.ts'
import type { LiveSample, SampleWindow } from './sampleWindow.ts'
import { assembleSummary } from './summary.ts'
import type { HarnessSummary } from './summary.ts'

export type { ValidationPoint } from './finalChecks.ts'
export type { RunPacing } from './pacing.ts'
export type { LiveSample } from './sampleWindow.ts'
export type { HarnessSummary, RunStatus } from './summary.ts'
export { runStatusOf } from './summary.ts'

export type RunnerOptions = {
  host: RunnerHost
  measure: Measure
  scenario: Scenario
  schedule: Schedule
  dispatch(event: BenchEvent): void
  pacing: RunPacing
  hasDeadline: boolean
  validate(state: State, point: ValidationPoint): readonly string[]
  readEnvironment(): Pick<RunEnvironment, 'buildMode'>
  onMounted?(mount: MountReading | null): void
  onStarted?(): void
  onSample?(sample: LiveSample): void
  onFinishing?(): void
  onDone(summary: HarnessSummary): void
}

export type Runner = { stop(): void; fail(reason: string): void }

type ProbeTicket = { dispatchedAt: number; deferredAtDispatch: number; owner: CostOwner | null }

type RunProgress = {
  nextIndex: number
  boardDelivered: number
  nextCheckpoint: number
  scheduleStartMs: number | null
  warmupFrameAt: number | null
  isWarm: boolean
  sampleOriginAt: number
  pausedSinceMs: number | null
  samplesTaken: number
  isFinishing: boolean
  isStopped: boolean
  isCutOff: boolean
  isFailed: boolean
  wasHidden: boolean
  isPreciseMemoryInfo: boolean
  mount: MountReading | null
  current: SampleWindow
  countsAtLastSample: CountTotals
  foldedDeferred: DeferredTotals
  spentMs: number
  probedEvents: number
  peakLoadPercent: number
  worstLagMs: number
}

type PendingHandles = { frame: number | null; delivery: number | null; finish: number | null }

export function createRunner(options: RunnerOptions): Runner {
  const { host, measure, scenario, schedule, pacing } = options
  const { events, checkpoints } = schedule
  const costWindow = measureCostWindow(events, scenario.durationMs)
  const buckets = createCostBuckets()
  const mismatches = createMismatchLog()
  const latencies: number[] = []
  const tickets: ProbeTicket[] = []
  const deliveries = host.createPipe()
  const probes = host.createPipe()
  const mountProbe = host.createPipe()
  const pending: PendingHandles = { frame: null, delivery: null, finish: null }
  const run: RunProgress = {
    nextIndex: 0,
    boardDelivered: 0,
    nextCheckpoint: 0,
    scheduleStartMs: null,
    warmupFrameAt: null,
    isWarm: false,
    sampleOriginAt: 0,
    pausedSinceMs: null,
    samplesTaken: 0,
    isFinishing: false,
    isStopped: false,
    isCutOff: false,
    isFailed: false,
    wasHidden: host.isHidden(),
    isPreciseMemoryInfo: false,
    mount: null,
    current: openSampleWindow(0),
    countsAtLastSample: measure.readCounts(),
    foldedDeferred: measure.readDeferredMs(),
    spentMs: 0,
    probedEvents: 0,
    peakLoadPercent: 0,
    worstLagMs: 0,
  }

  const stopWatchingVisibility = host.onVisibilityChange(() => {
    run.wasHidden ||= host.isHidden()
  })

  function addSpent(timeMs: number, probedEvents: number) {
    run.current.spentMs += timeMs
    run.current.probedEvents += probedEvents
    run.spentMs += timeMs
    run.probedEvents += probedEvents
  }

  function foldDeferred() {
    const latest = measure.readDeferredMs()
    addSpent(latest.total - run.foldedDeferred.total, 0)
    chargeDeferredDeltas(buckets, latest.byOwner, run.foldedDeferred.byOwner)
    run.foldedDeferred = latest
  }

  function requestDeliveryIn(delayMs: number) {
    const timerDelay = timerDelayOf(delayMs)
    if (timerDelay === null) deliveries.post()
    else pending.delivery = host.setTimer(() => deliveries.post(), timerDelay)
  }

  function noteBadgeCommit(kind: ComponentKind, view: unknown) {
    const startMs = run.scheduleStartMs
    if (kind !== 'badge' || startMs === null) return
    const unread = readUnreadCount(view)
    const shownAtMs = unread === null ? undefined : unreadShownAtMs(schedule, unread)
    if (shownAtMs === undefined) return
    const latencyMs = host.now() - (startMs + shownAtMs)
    latencies.push(latencyMs)
    run.current.worstUiLatencyMs = Math.max(run.current.worstUiLatencyMs ?? 0, latencyMs)
  }

  function resumeAfterPause(pauseBeganAt: number) {
    const checkpointIndex = run.nextCheckpoint
    const checkpoint = checkpoints[checkpointIndex]
    if (checkpoint !== undefined) {
      const point: ValidationPoint = {
        kind: 'checkpoint',
        index: checkpointIndex,
        atMs: checkpoint.atMs,
      }
      mismatches.add(options.validate(checkpoint.state, point))
    }
    run.nextCheckpoint = checkpointIndex + 1
    run.pausedSinceMs = null
    const resumedAt = host.now()
    run.current.finishedPausesMs += resumedAt - Math.max(pauseBeganAt, run.current.openedAt)
    if (run.scheduleStartMs !== null) run.scheduleStartMs += resumedAt - pauseBeganAt
    deliveries.post()
  }

  function pauseFor(checkpointAt: number) {
    run.pausedSinceMs = checkpointAt
    pending.delivery = host.setTimer(() => resumeAfterPause(checkpointAt), checkpointPauseMs)
  }

  function deliver(index: number, lagMs: number, scheduleStartMs: number) {
    const scheduled = events[index]
    if (scheduled === undefined) return
    run.nextIndex = index + 1
    if (!isAppEventType(scheduled.event.type)) run.boardDelivered += 1
    run.current.worstLagMs = Math.max(run.current.worstLagMs, lagMs)
    run.worstLagMs = Math.max(run.worstLagMs, lagMs)
    measure.countEvent(scheduled.touches)
    const owner = costOwnerOf(scheduled, costWindow.windowMs)
    const dispatchedAt = host.now()
    measure.setOwner(owner)
    measure.openProbeWindow()
    try {
      options.dispatch(scheduled.event)
    } catch (error) {
      measure.closeProbeWindow()
      mismatches.add([describeDispatchFailure(index, scheduled.event.type, error)])
      run.isFailed = true
      return
    } finally {
      measure.setOwner(null)
    }
    tickets.push({ dispatchedAt, deferredAtDispatch: measure.readDeferredMs().total, owner })
    const following = events[run.nextIndex]
    const followingDelayMs =
      pacing === 'realtime' && following !== undefined
        ? delayUntil(scheduleStartMs, following, host.now())
        : null
    const isFollowingDue = followingDelayMs !== null && timerDelayOf(followingDelayMs) === null
    if (followingDelayMs !== null && !isFollowingDue) requestDeliveryIn(followingDelayMs)
    postProbeAfterDispatchWork(isFollowingDue)
  }

  function postProbeAfterDispatchWork(isFollowingDue: boolean) {
    host.queueMicrotask(() => {
      probes.post()
      if (isFollowingDue) deliveries.post()
    })
  }

  function takeDeliveryTurn() {
    const index = run.nextIndex
    const next = events[index]
    const scheduleStartMs = run.scheduleStartMs
    const isHeld = run.isStopped || run.isFailed || run.pausedSinceMs !== null
    if (next === undefined || scheduleStartMs === null || isHeld) return
    const nowMs = host.now()
    const verdict = decideDelivery({
      pacing,
      hasDeadline: options.hasDeadline,
      nowMs,
      scheduleStartMs,
      durationMs: scenario.durationMs,
      next,
      isCheckpointDue: checkpoints[run.nextCheckpoint]?.eventIndex === index,
    })
    if (verdict.kind === 'cutOff') run.isCutOff = true
    else if (verdict.kind === 'pause') pauseFor(nowMs)
    else if (verdict.kind === 'wait') requestDeliveryIn(verdict.delayMs)
    else deliver(index, verdict.lagMs, scheduleStartMs)
  }

  function closeProbe() {
    const ticket = tickets.shift()
    if (ticket === undefined) return
    const nestedDeferredMs = measure.readDeferredMs().total - ticket.deferredAtDispatch
    const eventTimeMs = host.now() - ticket.dispatchedAt - nestedDeferredMs
    addSpent(eventTimeMs, 1)
    if (ticket.owner !== null) chargeBucket(buckets[ticket.owner], eventTimeMs, 1)
    measure.closeProbeWindow()
    if (pacing === 'drain') pending.delivery = host.setTimer(() => deliveries.post(), 0)
  }

  function takeSample(frameAt: number, scheduleStartMs: number) {
    const spanMs = activeSpanMs(run.current, frameAt, run.pausedSinceMs)
    const counts = measure.readCounts()
    foldDeferred()
    const loadPercent = loadPercentOf(run.current, spanMs)
    run.peakLoadPercent = Math.max(run.peakLoadPercent, loadPercent)
    run.samplesTaken += 1
    const worstUiLatencyMs = run.current.worstUiLatencyMs
    const sample: LiveSample = {
      ...countRates(counts, run.countsAtLastSample, spanMs),
      second: run.samplesTaken,
      elapsedMs: Math.round(frameAt - run.sampleOriginAt),
      lagMs: Math.round(run.current.worstLagMs),
      backlog: measureBacklog({
        events,
        scheduleStartMs,
        pausedSinceMs: run.pausedSinceMs,
        nowMs: host.now(),
        deliveredCount: run.nextIndex,
      }),
      uiLatencyMs: worstUiLatencyMs === null ? null : Math.round(worstUiLatencyMs),
      eventTimeMs: meanWindowEventTimeMs(run.current),
      loadPercent,
    }
    options.onSample?.(sample)
    run.countsAtLastSample = counts
    run.current = openSampleWindow(frameAt)
  }

  function startStream(frameAt: number) {
    measure.resetCounts()
    measure.onCommit(noteBadgeCommit)
    measure.startAttribution()
    run.countsAtLastSample = measure.readCounts()
    run.foldedDeferred = measure.readDeferredMs()
    run.scheduleStartMs = host.now()
    run.sampleOriginAt = frameAt
    run.current = openSampleWindow(frameAt)
    deliveries.post()
    options.onStarted?.()
  }

  function warmUp(frameAt: number) {
    if (run.isWarm) {
      startStream(frameAt)
      return
    }
    run.warmupFrameAt ??= frameAt
    if (frameAt - run.warmupFrameAt < scenario.warmupMs) return
    run.isPreciseMemoryInfo = measure.takeIsPreciseMemoryInfo()
    measure.collectGarbage()
    run.isWarm = true
  }

  function finish() {
    pending.finish = null
    if (run.isStopped) return
    foldDeferred()
    const delivered = run.nextIndex
    const end = endStateOf(schedule, delivered)
    mismatches.add(options.validate(end.state, end.point))
    const sideEffects = checkSideEffects(schedule, delivered, measure.readSideEffectRuns)
    mismatches.add(sideEffects.mismatches)
    const totals = measure.readCounts()
    const recomputes = measure.readRecomputes()
    mismatches.add(listNeverRecomputed(recomputes))
    const summary = assembleSummary({
      totals,
      renders: measure.readRenderTotals(),
      recomputes,
      sideEffectReference: sideEffects.reference,
      delivery: { delivered, scheduled: events.length, deliveredBoardEvents: run.boardDelivered },
      spentMs: run.spentMs,
      probedEvents: run.probedEvents,
      peakLoadPercent: run.peakLoadPercent,
      costWindow,
      buckets,
      mount: run.mount,
      rawDeriveMs: measure.readDeriveMs(),
      scale: scenario.scale,
      mismatches,
      rawMaxLagMs: run.worstLagMs,
      latencies,
      environment: {
        buildMode: options.readEnvironment().buildMode,
        isGcExposed: measure.isGcExposed,
        isPreciseMemoryInfo: run.isPreciseMemoryInfo,
        isHighlighting: measure.isHighlighting,
        wasHidden: run.wasHidden,
      },
      unattributedCommits: measure.readUnattributedCommits(),
      pacing,
      hasDeadline: options.hasDeadline,
    })
    stop()
    measure.collectGarbage()
    options.onDone(summary)
  }

  function isOver() {
    return isRunOver({
      pacing,
      isCutOff: run.isCutOff,
      isFailed: run.isFailed,
      deliveredCount: run.nextIndex,
      eventCount: events.length,
      samplesTaken: run.samplesTaken,
      durationMs: scenario.durationMs,
    })
  }

  function beginFinishing() {
    run.isFinishing = true
    options.onFinishing?.()
    pending.finish = host.setTimer(finish, finishDelayMs)
  }

  function finishBeforeStream() {
    measure.resetCounts()
    run.countsAtLastSample = measure.readCounts()
    run.foldedDeferred = measure.readDeferredMs()
    beginFinishing()
  }

  function onFrame(frameAt: number) {
    pending.frame = null
    if (run.isStopped) return
    const isFailedBeforeStream = run.scheduleStartMs === null && run.isFailed
    if (isFailedBeforeStream && !run.isFinishing) finishBeforeStream()
    if (run.scheduleStartMs === null && !run.isFailed) warmUp(frameAt)
    const scheduleStartMs = run.scheduleStartMs
    if (scheduleStartMs !== null && pacing === 'realtime') {
      const scheduleElapsedMs = (run.pausedSinceMs ?? frameAt) - scheduleStartMs
      if (scheduleElapsedMs >= (run.samplesTaken + 1) * sampleIntervalMs) {
        takeSample(frameAt, scheduleStartMs)
      }
    }
    if (scheduleStartMs !== null && !run.isFinishing && isOver()) beginFinishing()
    pending.frame = host.requestFrame(onFrame)
  }

  function stop() {
    if (run.isStopped) return
    run.isStopped = true
    stopWatchingVisibility()
    if (pending.frame !== null) host.cancelFrame(pending.frame)
    if (pending.delivery !== null) host.clearTimer(pending.delivery)
    if (pending.finish !== null) host.clearTimer(pending.finish)
    measure.onCommit(null)
    for (const pipe of [deliveries, probes, mountProbe]) {
      pipe.listen(null)
      pipe.close()
    }
  }

  deliveries.listen(takeDeliveryTurn)
  probes.listen(closeProbe)
  mountProbe.listen(() => {
    run.mount = measure.takeMount()
    measure.startMemoryPrecisionProbe()
    options.onMounted?.(run.mount)
  })
  mountProbe.post()
  pending.frame = host.requestFrame(onFrame)

  return {
    stop,
    fail(reason) {
      if (run.isStopped) return
      mismatches.add([reason])
      run.isFailed = true
    },
  }
}
