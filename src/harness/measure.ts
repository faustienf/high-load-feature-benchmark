import { createDerive } from '../core/derive.ts'
import type { Derive, DeriveRunner } from '../core/derive.ts'
import { recordFromKeys } from '../core/recordFromKeys.ts'
import { componentKinds, derivedNames } from '../core/types.ts'
import type { ComponentKind, DerivedName, SideEffect } from '../core/types.ts'
import type { RenderedView } from '../core/views.ts'
import type { ActualVsReference, CountTotals, RenderCounts } from '../results/passTypes.ts'
import { createCommitAttribution } from './attribution.ts'
import { createDeferredLedger } from './deferred.ts'
import type { CostOwner, DeferredTotals, DeferredWork } from './deferred.ts'
import type { RunnerHost } from './host.ts'
import { createMountWindow } from './mount.ts'
import type { MountReading } from './mount.ts'

export type { CostOwner, DeferredTotals, DeferredWork } from './deferred.ts'
export type { MountReading } from './mount.ts'

export type CommitFlags = { isMount: boolean; isWasted: boolean }

export type CommitListener = (kind: ComponentKind, view: unknown) => void

export type SceneMeasure = {
  readonly derive: Derive
  readonly deriveRunner: DeriveRunner
  readonly deferred: DeferredWork
  readonly isHighlighting: boolean
  runSideEffect(sideEffect: SideEffect): void
  recordCommit(kind: ComponentKind, key: string, view: unknown, flags: CommitFlags): void
  forgetView(kind: ComponentKind, key: string): void
  markMountStart(): void
}

export type Measure = SceneMeasure & {
  readonly isGcExposed: boolean
  setHighlighting(isHighlighting: boolean): void
  readRendered(kind: ComponentKind): RenderedView[]
  countEvent(touches: readonly DerivedName[]): void
  resetCounts(): void
  readCounts(): CountTotals
  readRenderTotals(): Record<ComponentKind, RenderCounts>
  readRecomputes(): Record<DerivedName, ActualVsReference>
  readSideEffectRuns(sideEffectId: number): number
  readDeriveMs(): number
  setOwner(owner: CostOwner | null): void
  readDeferredMs(): DeferredTotals
  openProbeWindow(): void
  closeProbeWindow(): void
  startAttribution(): void
  readUnattributedCommits(): number
  onCommit(listener: CommitListener | null): void
  takeMount(): MountReading | null
  startMemoryPrecisionProbe(): void
  takeIsPreciseMemoryInfo(): boolean
  collectGarbage(): void
}

type ViewSlot = { view: unknown; instances: number }

const countedTotals = [
  'events',
  'sideEffects',
  'mounts',
  'renders',
  'wastedRenders',
  'recomputes',
] as const satisfies readonly (keyof CountTotals)[]

function zeroTotals(): CountTotals {
  return recordFromKeys(countedTotals, () => 0)
}

function zeroRenderCounts(): RenderCounts {
  return { mounts: 0, renders: 0, wastedRenders: 0 }
}

function zeroRenderTotals() {
  return recordFromKeys(componentKinds, zeroRenderCounts)
}

function zeroRecomputes() {
  return recordFromKeys(derivedNames, (): ActualVsReference => ({ actual: 0, reference: 0 }))
}

function snapshotOf(view: unknown): unknown {
  if (Array.isArray(view)) return view.slice()
  if (typeof view === 'object' && view !== null) return { ...view }
  return view
}

function createViewRegistry() {
  const slotsByKind = new Map<ComponentKind, Map<string, ViewSlot>>(
    componentKinds.map((kind) => [kind, new Map()]),
  )

  function slotsOf(kind: ComponentKind) {
    const slots = slotsByKind.get(kind)
    if (slots === undefined) throw new RangeError(`unknown component kind ${kind}`)
    return slots
  }

  return {
    remember(kind: ComponentKind, key: string, view: unknown, isMount: boolean) {
      const slots = slotsOf(kind)
      const instances = slots.get(key)?.instances ?? 0
      slots.set(key, { view: snapshotOf(view), instances: isMount ? instances + 1 : instances })
    },
    forget(kind: ComponentKind, key: string) {
      const slots = slotsOf(kind)
      const slot = slots.get(key)
      if (slot === undefined || slot.instances <= 1) slots.delete(key)
      else slots.set(key, { ...slot, instances: slot.instances - 1 })
    },
    list(kind: ComponentKind): RenderedView[] {
      return Array.from(slotsOf(kind), ([key, { view, instances }]) => ({ key, view, instances }))
    },
  }
}

export function createMeasure(options: { host: RunnerHost; isHighlighting: boolean }): Measure {
  const { host } = options
  const views = createViewRegistry()
  const attribution = createCommitAttribution()
  const ledger = createDeferredLedger(host, attribution)
  const mountWindow = createMountWindow(host)
  let highlighting = options.isHighlighting
  let totals = zeroTotals()
  let renderTotals = zeroRenderTotals()
  let recomputes = zeroRecomputes()
  let sideEffectRuns = new Map<number, number>()
  let deriveMs = 0
  let commitListener: CommitListener | null = null

  const deriveRunner: DeriveRunner = (name, compute) => {
    totals.recomputes += 1
    recomputes[name].actual += 1
    const computeStart = host.now()
    const result = compute()
    deriveMs += host.now() - computeStart
    return result
  }

  function countRender(kind: ComponentKind, { isMount, isWasted }: CommitFlags) {
    const forKind = renderTotals[kind]
    if (isMount) {
      forKind.mounts += 1
      totals.mounts += 1
      return
    }
    forKind.renders += 1
    totals.renders += 1
    if (!isWasted) return
    forKind.wastedRenders += 1
    totals.wastedRenders += 1
  }

  return {
    derive: createDerive(deriveRunner),
    deriveRunner,
    deferred: ledger.work,
    get isHighlighting() {
      return highlighting
    },
    isGcExposed: host.collectGarbage !== null,
    setHighlighting(isHighlighting) {
      highlighting = isHighlighting
    },
    runSideEffect({ id }) {
      totals.sideEffects += 1
      sideEffectRuns.set(id, (sideEffectRuns.get(id) ?? 0) + 1)
    },
    recordCommit(kind, key, view, flags) {
      views.remember(kind, key, view, flags.isMount)
      attribution.noteCommit()
      commitListener?.(kind, view)
      countRender(kind, flags)
    },
    forgetView: views.forget,
    markMountStart: mountWindow.markStart,
    readRendered: views.list,
    countEvent(touches) {
      totals.events += 1
      for (const name of touches) recomputes[name].reference += 1
    },
    resetCounts() {
      totals = zeroTotals()
      renderTotals = zeroRenderTotals()
      recomputes = zeroRecomputes()
      sideEffectRuns = new Map()
      deriveMs = 0
      ledger.reset()
      attribution.reset()
    },
    readCounts: () => ({ ...totals }),
    readRenderTotals: () => recordFromKeys(componentKinds, (kind) => ({ ...renderTotals[kind] })),
    readRecomputes: () => recordFromKeys(derivedNames, (name) => ({ ...recomputes[name] })),
    readSideEffectRuns: (sideEffectId) => sideEffectRuns.get(sideEffectId) ?? 0,
    readDeriveMs: () => deriveMs,
    setOwner: ledger.setOwner,
    readDeferredMs: ledger.read,
    openProbeWindow: attribution.openProbeWindow,
    closeProbeWindow: attribution.closeProbeWindow,
    startAttribution: attribution.start,
    readUnattributedCommits: attribution.readUnattributed,
    onCommit(listener) {
      commitListener = listener
    },
    takeMount: mountWindow.take,
    startMemoryPrecisionProbe: mountWindow.startPrecisionProbe,
    takeIsPreciseMemoryInfo: mountWindow.takeIsPrecise,
    collectGarbage() {
      host.collectGarbage?.()
    },
  }
}
