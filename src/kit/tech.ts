import type { ComponentType, FunctionComponent, ReactNode } from 'react'
import type { Derive } from '../core/derive.ts'
import type {
  BenchEvent,
  CardView,
  DerivedName,
  FeatureStatus,
  Filter,
  PresenceCounts,
  SelectedDetails,
  SideEffect,
  SortKey,
  State,
  VisibleStats,
} from '../core/types.ts'
import type { DeferredWork } from '../harness/measure.ts'
import type { technologyExceptions, technologyHookNames } from './contractNames.ts'
import { provideHandles } from './handles.tsx'
import type { HandlesProviderProps } from './handles.tsx'

export type {
  BenchEvent,
  BenchEventOf,
  CardView,
  DerivedName,
  EventType,
  Feature,
  FeatureStatus,
  Filter,
  Presence,
  PresenceCounts,
  PresenceFilter,
  SelectedDetails,
  SideEffect,
  SideEffectKind,
  SortKey,
  State,
  User,
  VisibleStats,
} from '../core/types.ts'
export type { Derive, VisibleView } from '../core/derive.ts'
export type { DeferredWork } from '../harness/measure.ts'
export { getFeatureBucket as featureBucket } from '../core/appLoad.ts'
export { shallowEqual } from '../core/shallowEqual.ts'
export { createHandlesContext } from './handles.tsx'
export { technologyExceptions, technologyHookNames } from './contractNames.ts'
export type { HandlesProviderProps } from './handles.tsx'

export type TechnologyException = (typeof technologyExceptions)[number]

export type TechnologyMeta = {
  id: string
  label: string
  packages: readonly string[]
  homepage?: string
  equalityTools: readonly { api: string; docs: string }[]
  notes?: string
  variantOf?: string
  exceptions?: readonly TechnologyException[]
  timerMovedValues?: readonly DerivedName[]
  paletteSlot: number
}

export function defineTechnology(meta: TechnologyMeta): TechnologyMeta {
  return meta
}

export class NotImplementedError extends Error {
  override name = 'NotImplementedError'
  readonly piece: string

  constructor(piece: string) {
    super(`${piece} is not implemented yet`)
    this.piece = piece
  }
}

export function notImplemented(piece: string): never {
  throw new NotImplementedError(piece)
}

export type StoreInput = {
  state: State
  sideEffects: readonly SideEffect[]
  derive: Derive
  runSideEffect(sideEffect: SideEffect): void
  deferred: DeferredWork
}

export type TechStore<Handles> = {
  dispatch(event: BenchEvent): void
  handles: Handles
  dispose?(): void
}

export type CreateStore<Handles> = (input: StoreInput) => TechStore<Handles>

export type CardData = Omit<CardView, 'id'>

export type BoardHooks = {
  usePresenceCounts(): PresenceCounts
  useTotalScore(): number
  useFollowedOnline(): number
  useVisibleStats(): VisibleStats
  useUnread(): number
  useClock(): number
  useFilterBar(): { filter: Filter; sort: SortKey }
  useVisibleIds(): readonly number[]
  useCard(id: number): CardData
  useTopIds(): readonly number[]
  useLeaderboardRow(id: number): { name: string; score: number }
  useSelected(): SelectedDetails | null
}

export type FeatureHooks = {
  useFeatureBucket(featureId: number): number
  useFeatureStatus(featureId: number): FeatureStatus
  useFeatureData(featureId: number): number
}

export type TechnologyHooks = BoardHooks & FeatureHooks

export type TechnologyHookName = (typeof technologyHookNames)[number]

export type ComponentWrapper = <Props extends object>(
  component: FunctionComponent<Props>,
) => FunctionComponent<Props>

export type BindingsSpec<Handles> = TechnologyHooks & {
  createStore: CreateStore<Handles>
  Provider?: ComponentType<HandlesProviderProps<Handles>>
  wrapComponent?: ComponentWrapper
}

export type OpenedStore = {
  dispatch(event: BenchEvent): void
  provide(children: ReactNode): ReactNode
  dispose(): void
}

export type TechnologyBindings = {
  readonly hooks: TechnologyHooks
  readonly wrapComponent?: ComponentWrapper
  open(input: StoreInput): OpenedStore
}

function pickHooks(spec: TechnologyHooks): TechnologyHooks {
  return {
    usePresenceCounts: spec.usePresenceCounts,
    useTotalScore: spec.useTotalScore,
    useFollowedOnline: spec.useFollowedOnline,
    useVisibleStats: spec.useVisibleStats,
    useUnread: spec.useUnread,
    useClock: spec.useClock,
    useFilterBar: spec.useFilterBar,
    useVisibleIds: spec.useVisibleIds,
    useCard: spec.useCard,
    useTopIds: spec.useTopIds,
    useLeaderboardRow: spec.useLeaderboardRow,
    useSelected: spec.useSelected,
    useFeatureBucket: spec.useFeatureBucket,
    useFeatureStatus: spec.useFeatureStatus,
    useFeatureData: spec.useFeatureData,
  }
}

export function defineBindings<Handles>(spec: BindingsSpec<Handles>): TechnologyBindings {
  const { createStore, Provider } = spec
  return {
    hooks: pickHooks(spec),
    wrapComponent: spec.wrapComponent,
    open(input) {
      const store = createStore(input)
      return {
        dispatch: (event) => store.dispatch(event),
        provide: (children: ReactNode) => provideHandles(Provider, store.handles, children),
        dispose: () => store.dispose?.(),
      }
    },
  }
}
