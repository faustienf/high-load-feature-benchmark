import { computeAppComponentView, getAppComponentReads, getAppSize } from './appLoad.ts'
import { itemAt } from './itemAt.ts'
import { shallowEqual } from './shallowEqual.ts'
import { appEventTypes, boardComponentKinds } from './types.ts'
import type {
  AppComponentView,
  BenchEvent,
  BenchEventOf,
  ComponentKind,
  EventType,
  State,
} from './types.ts'
import { computeExpectedViews } from './views.ts'
import type { ExpectedViews } from './views.ts'

export type ViewChangeKind = 'mount' | 'render' | 'unmount'

export type ViewChange = {
  kind: ComponentKind
  key: string
  change: ViewChangeKind
  view: unknown
}

export type ViewDiff = {
  readonly initialChanges: readonly ViewChange[]
  apply(next: State, event: BenchEvent): ViewChange[]
}

type AppEvent = BenchEventOf<'featureCounter' | 'requestStart' | 'requestDone'>

const appEventTypeSet: ReadonlySet<EventType> = new Set(appEventTypes)
const boardOnlyScale = 0
const noViews: ReadonlyMap<string, unknown> = new Map()

function isAppEvent(event: BenchEvent): event is AppEvent {
  return appEventTypeSet.has(event.type)
}

function listReadersByFeature(componentCount: number, featureCount: number): number[][] {
  const readers = Array.from({ length: featureCount }, () => new Set<number>())
  for (let componentId = 0; componentId < componentCount; componentId += 1) {
    for (const featureId of Object.values(getAppComponentReads(componentId, featureCount))) {
      itemAt(readers, featureId).add(componentId)
    }
  }
  return readers.map((componentIds) => [...componentIds])
}

function changeOf(
  before: ReadonlyMap<string, unknown>,
  key: string,
  view: unknown,
): ViewChangeKind | null {
  if (!before.has(key)) return 'mount'
  return shallowEqual(before.get(key), view) ? null : 'render'
}

function diffKind(
  kind: ComponentKind,
  before: ReadonlyMap<string, unknown>,
  after: ReadonlyMap<string, unknown>,
): ViewChange[] {
  const changes: ViewChange[] = []
  for (const [key, view] of after) {
    const change = changeOf(before, key, view)
    if (change !== null) changes.push({ kind, key, change, view })
  }
  for (const [key, view] of before) {
    if (!after.has(key)) changes.push({ kind, key, change: 'unmount', view })
  }
  return changes
}

function diffBoard(before: ExpectedViews | null, after: ExpectedViews): ViewChange[] {
  return boardComponentKinds.flatMap((kind) =>
    diffKind(kind, before?.[kind] ?? noViews, after[kind]),
  )
}

function appChange(view: AppComponentView, change: ViewChangeKind): ViewChange {
  return { kind: 'appComponent', key: String(view.id), change, view }
}

export function createViewDiff(initialState: State, scale: number): ViewDiff {
  const componentCount = getAppSize(scale).components
  const readersByFeature = listReadersByFeature(componentCount, initialState.features.length)
  const appViews = Array.from({ length: componentCount }, (_, componentId) =>
    computeAppComponentView(componentId, initialState.features),
  )
  let boardViews = computeExpectedViews(initialState, boardOnlyScale)

  function applyAppEvent(next: State, featureId: number): ViewChange[] {
    return itemAt(readersByFeature, featureId).flatMap((componentId) => {
      const view = computeAppComponentView(componentId, next.features)
      if (shallowEqual(itemAt(appViews, componentId), view)) return []
      appViews[componentId] = view
      return [appChange(view, 'render')]
    })
  }

  function applyBoardEvent(next: State): ViewChange[] {
    const after = computeExpectedViews(next, boardOnlyScale)
    const changes = diffBoard(boardViews, after)
    boardViews = after
    return changes
  }

  return {
    initialChanges: [
      ...diffBoard(null, boardViews),
      ...appViews.map((view) => appChange(view, 'mount')),
    ],
    apply: (next, event) =>
      isAppEvent(event) ? applyAppEvent(next, event.id) : applyBoardEvent(next),
  }
}
