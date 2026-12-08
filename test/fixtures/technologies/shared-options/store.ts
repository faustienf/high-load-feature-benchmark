import { createSelector } from '@reduxjs/toolkit'
import { shallowEqual } from 'react-redux'
import type {
  BenchEvent,
  BenchEventOf,
  CreateStore,
  Derive,
  Feature,
  PresenceCounts,
  SelectedDetails,
  SideEffect,
  State,
  User,
  VisibleStats,
} from '../../../../src/kit/tech.ts'

export type Snapshot = {
  readonly state: State
  readonly visibleIds: readonly number[]
  readonly visibleStats: VisibleStats
  readonly presenceCounts: PresenceCounts
  readonly totalScore: number
  readonly topIds: readonly number[]
  readonly followedOnline: number
  readonly selectedDetails: SelectedDetails | null
}

export type SnapshotStore = {
  subscribe(listener: () => void): () => void
  read(): Snapshot
}

function hasSameValues(left: unknown, right: unknown) {
  if (Object.is(left, right)) return true
  if (typeof left !== 'object' || typeof right !== 'object' || left === null || right === null) {
    return false
  }
  const leftValues = Object.values(left)
  const rightValues = Object.values(right)
  return (
    leftValues.length === rightValues.length &&
    leftValues.every((value, index) => Object.is(value, rightValues[index]))
  )
}

function keepEqual<Value>(last: Value | undefined, next: Value): Value {
  return last !== undefined && hasSameValues(last, next) ? last : next
}

export function itemAt<Item>(items: readonly Item[], index: number): Item {
  const item = items[index]
  if (item === undefined) throw new RangeError(`there is no item ${index}`)
  return item
}

function usersOf(users: readonly User[], ids: readonly number[]) {
  return ids.map((id) => itemAt(users, id))
}

const keepShallowEqualResult = { memoizeOptions: { resultEqualityCheck: shallowEqual } }

function visibleIdsSelectorOf(derive: Derive) {
  return createSelector(
    [
      (state: State) => state.users,
      (state: State) => state.followedIds,
      (state: State) => state.filter,
      (state: State) => state.sort,
    ],
    (users, followedIds, filter, sort) =>
      derive.visibleIds(users, () => followedIds, { filter, sort }),
    keepShallowEqualResult,
  )
}

type VisibleIdsSelector = ReturnType<typeof visibleIdsSelectorOf>

function snapshotOf(
  derive: Derive,
  selectVisibleIds: VisibleIdsSelector,
  state: State,
  last?: Snapshot,
): Snapshot {
  const { users, followedIds, selectedId, isLeaderboardOpen } = state
  const visibleIds = selectVisibleIds(state)
  return {
    state,
    visibleIds,
    visibleStats: keepEqual(last?.visibleStats, derive.visibleStats(usersOf(users, visibleIds))),
    presenceCounts: keepEqual(last?.presenceCounts, derive.presenceCounts(users)),
    totalScore: derive.totalScore(users),
    topIds: keepEqual(
      last?.topIds,
      derive.topIds(isLeaderboardOpen, () => users),
    ),
    followedOnline: derive.followedOnline(usersOf(users, followedIds)),
    selectedDetails: keepEqual(
      last?.selectedDetails,
      derive.selectedDetails(users[selectedId], followedIds.includes(selectedId)),
    ),
  }
}

type UserEvent = BenchEventOf<'score' | 'presence'>
type FeatureEvent = BenchEventOf<'featureCounter' | 'requestStart' | 'requestDone'>
type ControlEvent = Exclude<BenchEvent, UserEvent | FeatureEvent>

function isUserEvent(event: BenchEvent): event is UserEvent {
  return event.type === 'score' || event.type === 'presence'
}

function isFeatureEvent(event: BenchEvent): event is FeatureEvent {
  return ['featureCounter', 'requestStart', 'requestDone'].includes(event.type)
}

function changedUser(user: User, event: UserEvent): User {
  if (event.type === 'score') return { ...user, score: user.score + event.delta }
  return { ...user, presence: event.presence, score: event.score }
}

function changedFeature(feature: Feature, event: FeatureEvent): Feature {
  if (event.type === 'featureCounter') return { ...feature, counter: feature.counter + event.delta }
  if (event.type === 'requestStart') return { ...feature, status: 'loading' }
  return { ...feature, status: 'ready', data: event.data }
}

function controlChange(state: State, event: ControlEvent): Partial<State> {
  if (event.type === 'follow') {
    const kept = state.followedIds.filter((id) => id !== event.id)
    return { followedIds: event.isFollowed ? kept.concat(event.id) : kept }
  }
  if (event.type === 'unread') return { unread: state.unread + event.delta }
  if (event.type === 'clock') return { clockSeconds: event.seconds }
  if (event.type === 'leaderboard') return { isLeaderboardOpen: event.isOpen }
  if (event.type === 'select') return { selectedId: event.id }
  return event.type === 'sort' ? { sort: event.sort } : { filter: event.filter }
}

function nextState(state: State, event: BenchEvent): State {
  if (isUserEvent(event)) {
    return {
      ...state,
      users: state.users.with(event.id, changedUser(itemAt(state.users, event.id), event)),
    }
  }
  if (isFeatureEvent(event)) {
    const feature = changedFeature(itemAt(state.features, event.id), event)
    return { ...state, features: state.features.with(event.id, feature) }
  }
  return { ...state, ...controlChange(state, event) }
}

function sideEffectsOf(sideEffects: readonly SideEffect[], event: BenchEvent) {
  return event.type === 'requestDone'
    ? sideEffects.filter((sideEffect) => sideEffect.featureId === event.id)
    : []
}

export const createSharedOptionsStore: CreateStore<SnapshotStore> = ({
  state,
  sideEffects,
  derive,
  runSideEffect,
}) => {
  const listeners = new Set<() => void>()
  const selectVisibleIds = visibleIdsSelectorOf(derive)
  let snapshot = snapshotOf(derive, selectVisibleIds, state)
  return {
    dispatch(event) {
      snapshot = snapshotOf(derive, selectVisibleIds, nextState(snapshot.state, event), snapshot)
      for (const sideEffect of sideEffectsOf(sideEffects, event)) runSideEffect(sideEffect)
      for (const listener of listeners) listener()
    },
    handles: {
      subscribe(listener) {
        listeners.add(listener)
        return () => listeners.delete(listener)
      },
      read: () => snapshot,
    },
    dispose: () => listeners.clear(),
  }
}
