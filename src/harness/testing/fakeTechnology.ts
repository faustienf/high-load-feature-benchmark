import type { DeriveRunner } from '../../core/derive.ts'
import { applyEvent } from '../../core/state.ts'
import { createDerivedInputsReader, listTouchedDerived } from '../../core/touches.ts'
import type { DerivedInputs } from '../../core/touches.ts'
import { appEventTypes } from '../../core/types.ts'
import type {
  BenchEvent,
  ComponentKind,
  DerivedName,
  EventType,
  SideEffect,
  State,
} from '../../core/types.ts'
import { createViewDiff } from '../../core/viewDiff.ts'
import type { ViewChange } from '../../core/viewDiff.ts'

export type DispatchCostClass = 'board' | 'app' | 'filterSort'

export type CommitTiming = 'microtask' | 'deferred'

export type FakeProfile = {
  dispatchCostMs: Readonly<Record<DispatchCostClass, number>>
  commitCostMs: number
  deriveCostMs: number
  mountCostMs: number
  commits: CommitTiming
  throwAtEvent: number | null
  skipRecompute: DerivedName | null
  skipSideEffectId: number | null
}

export type FakeClock = {
  advance(ms: number): void
  queueMicrotask(callback: () => void): void
  setTimer(callback: () => void, delayMs: number): number
}

export type FakeCommitFlags = { isMount: boolean; isWasted: boolean }

export type FakeSink = {
  readonly deriveRunner: DeriveRunner
  readonly deferred: { capture(callback: () => void): () => void }
  runSideEffect(sideEffect: SideEffect): void
  recordCommit(kind: ComponentKind, key: string, view: unknown, flags: FakeCommitFlags): void
  forgetView(kind: ComponentKind, key: string): void
  markMountStart(): void
}

export type FakeTechnologyInput = {
  clock: FakeClock
  sink: FakeSink
  initialState: State
  sideEffects: readonly SideEffect[]
  scale: number
  profile: FakeProfile
}

export type FakeTechnology = {
  mount(): void
  dispatch(event: BenchEvent): void
  readDispatchCount(): number
}

const appEventTypeSet: ReadonlySet<EventType> = new Set(appEventTypes)

export function dispatchCostClassOf(type: EventType): DispatchCostClass {
  if (type === 'filter' || type === 'sort') return 'filterSort'
  return appEventTypeSet.has(type) ? 'app' : 'board'
}

function groupSideEffectsByFeature(
  sideEffects: readonly SideEffect[],
  skippedId: number | null,
): Map<number, SideEffect[]> {
  const byFeature = new Map<number, SideEffect[]>()
  const ordered = [...sideEffects].sort((left, right) => left.id - right.id)
  for (const sideEffect of ordered) {
    if (sideEffect.id === skippedId) continue
    const group = byFeature.get(sideEffect.featureId) ?? []
    group.push(sideEffect)
    byFeature.set(sideEffect.featureId, group)
  }
  return byFeature
}

export function createFakeTechnology(input: FakeTechnologyInput): FakeTechnology {
  const { clock, sink, profile } = input
  const viewDiff = createViewDiff(input.initialState, input.scale)
  const readInputs = createDerivedInputsReader()
  const skippedSideEffectId = profile.skipSideEffectId
  const sideEffectsByFeature = groupSideEffectsByFeature(input.sideEffects, skippedSideEffectId)
  let state = input.initialState
  let inputs = readInputs(state)
  let dispatchCount = 0

  function recordChanges(changes: readonly ViewChange[]) {
    for (const { kind, key, change, view } of changes) {
      clock.advance(profile.commitCostMs)
      if (change === 'unmount') sink.forgetView(kind, key)
      else sink.recordCommit(kind, key, view, { isMount: change === 'mount', isWasted: false })
    }
  }

  function deriveTouched(nextInputs: DerivedInputs) {
    for (const name of listTouchedDerived(inputs, nextInputs)) {
      if (name !== profile.skipRecompute) {
        sink.deriveRunner(name, () => clock.advance(profile.deriveCostMs))
      }
    }
  }

  function runSideEffectsOf(event: BenchEvent) {
    if (event.type !== 'requestDone') return
    const sideEffects = sideEffectsByFeature.get(event.id) ?? []
    for (const sideEffect of sideEffects) sink.runSideEffect(sideEffect)
  }

  function scheduleCommit(commit: () => void) {
    if (profile.commits === 'microtask') clock.queueMicrotask(commit)
    else clock.setTimer(sink.deferred.capture(commit), 0)
  }

  return {
    mount() {
      sink.markMountStart()
      recordChanges(viewDiff.initialChanges)
      clock.advance(profile.mountCostMs)
    },
    dispatch(event) {
      const eventIndex = dispatchCount
      dispatchCount += 1
      const next = applyEvent(state, event)
      const nextInputs = readInputs(next)
      deriveTouched(nextInputs)
      runSideEffectsOf(event)
      clock.advance(profile.dispatchCostMs[dispatchCostClassOf(event.type)])
      state = next
      inputs = nextInputs
      scheduleCommit(() => recordChanges(viewDiff.apply(next, event)))
      if (eventIndex === profile.throwAtEvent) {
        throw new Error(`scripted dispatch failure at event ${eventIndex}`)
      }
    },
    readDispatchCount: () => dispatchCount,
  }
}
