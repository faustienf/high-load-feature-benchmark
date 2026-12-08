import { computeAppComponentView, getAppSize } from './appLoad.ts'
import {
  computeFollowedOnline,
  computePresenceCounts,
  computeSelectedDetails,
  computeTopIds,
  computeTotalScore,
  computeVisibleIds,
  computeVisibleStats,
} from './derive.ts'
import { shallowEqual } from './shallowEqual.ts'
import { pickUsers } from './touches.ts'
import { componentKinds } from './types.ts'
import type { CardView, ComponentKind, LeaderboardRowView, State, Views } from './types.ts'

export const singleViewKey = 'single'

export type ExpectedViews = {
  readonly [Kind in ComponentKind]: ReadonlyMap<string, Views[Kind]>
}

export type RenderedView = {
  key: string
  view: unknown
  instances: number
}

function single<View>(view: View): ReadonlyMap<string, View> {
  return new Map([[singleViewKey, view]])
}

function keyedById<View extends { id: number }>(views: readonly View[]): ReadonlyMap<string, View> {
  return new Map(views.map((view) => [String(view.id), view]))
}

export function computeExpectedViews(state: State, scale: number): ExpectedViews {
  const { users, followedIds, selectedId } = state
  const followed = new Set(followedIds)
  const visibleIds = computeVisibleIds(users, () => followedIds, state)
  const visibleUsers = pickUsers(users, visibleIds)
  const topIds = computeTopIds(state.isLeaderboardOpen, () => users)

  const cards = visibleUsers.map(({ id, name, score, presence }): CardView => ({
    id,
    name,
    score,
    presence,
    isFollowed: followed.has(id),
    isSelected: id === selectedId,
  }))
  const leaderboardRows = pickUsers(users, topIds).map(
    ({ id, name, score }, index): LeaderboardRowView => ({ id, rank: index + 1, name, score }),
  )
  const appComponents = Array.from({ length: getAppSize(scale).components }, (_, id) =>
    computeAppComponentView(id, state.features),
  )

  return {
    board: single(null),
    presenceCounts: single(computePresenceCounts(users)),
    totalScore: single({ value: computeTotalScore(users) }),
    followedOnline: single({ value: computeFollowedOnline(pickUsers(users, followedIds)) }),
    visibleStats: single(computeVisibleStats(visibleUsers)),
    filterBar: single({ ...state.filter, sort: state.sort }),
    grid: single(visibleIds),
    card: keyedById(cards),
    leaderboard: single(topIds),
    leaderboardRow: keyedById(leaderboardRows),
    selected: single(computeSelectedDetails(users[selectedId], followed.has(selectedId))),
    badge: single({ unread: state.unread }),
    clock: single({ seconds: state.clockSeconds }),
    appComponent: keyedById(appComponents),
  }
}

function viewLabel(kind: ComponentKind, key: string) {
  return `${kind}[${key}]`
}

function describeExpectedView(
  label: string,
  expectedView: unknown,
  renderedByKey: ReadonlyMap<string, unknown>,
  key: string,
): string[] {
  if (!renderedByKey.has(key)) return [`${label} is missing`]
  const renderedView = renderedByKey.get(key)
  if (shallowEqual(renderedView, expectedView)) return []
  return [
    `${label} shows ${JSON.stringify(renderedView)} instead of ${JSON.stringify(expectedView)}`,
  ]
}

function listKindMismatches(
  kind: ComponentKind,
  expected: ReadonlyMap<string, unknown>,
  rendered: readonly RenderedView[],
): string[] {
  const renderedByKey = new Map(rendered.map(({ key, view }) => [key, view]))
  const duplicated = rendered.flatMap(({ key, instances }) =>
    instances > 1 ? [`${viewLabel(kind, key)} is mounted ${instances} times at once`] : [],
  )
  const wrong = [...expected].flatMap(([key, view]) =>
    describeExpectedView(viewLabel(kind, key), view, renderedByKey, key),
  )
  const unexpected = [...renderedByKey.keys()]
    .filter((key) => !expected.has(key))
    .map((key) => `${viewLabel(kind, key)} is not expected`)
  return [...duplicated, ...wrong, ...unexpected]
}

export function listViewMismatches(
  expected: ExpectedViews,
  readRendered: (kind: ComponentKind) => readonly RenderedView[],
): string[] {
  return componentKinds.flatMap((kind) =>
    listKindMismatches(kind, expected[kind], readRendered(kind)),
  )
}
