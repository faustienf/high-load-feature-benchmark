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
} from '../../kit/tech.ts'

export type ReferenceSnapshot = {
  readonly state: State
  readonly visibleIds: readonly number[]
  readonly visibleStats: VisibleStats
  readonly presenceCounts: PresenceCounts
  readonly totalScore: number
  readonly topIds: readonly number[]
  readonly followedOnline: number
  readonly selectedDetails: SelectedDetails | null
}

export type ReferenceStore = {
  subscribe(listener: () => void): () => void
  read(): ReferenceSnapshot
}

type Remembered<Value> = { readonly inputs: readonly unknown[]; readonly value: Value }

type DerivedState = {
  visibleIds: Remembered<readonly number[]>
  visibleUsers: readonly User[]
  visibleStats: Remembered<VisibleStats>
  presenceCounts: Remembered<PresenceCounts>
  totalScore: Remembered<number>
  topIds: Remembered<readonly number[]>
  followedUsers: Remembered<readonly User[]>
  followedOnline: Remembered<number>
  selectedDetails: Remembered<SelectedDetails | null>
}

function sameArrayItems(left: readonly unknown[], right: readonly unknown[]) {
  if (left.length !== right.length) return false
  for (let index = 0; index < left.length; index += 1) {
    if (!Object.is(left[index], right[index])) return false
  }
  return true
}

function sameOwnValues(left: object, right: object) {
  const names = Object.keys(left)
  if (names.length !== Object.keys(right).length) return false
  return names.every((name) => Object.is(Reflect.get(left, name), Reflect.get(right, name)))
}

function looksEqual(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true
  if (typeof left !== 'object' || typeof right !== 'object') return false
  if (left === null || right === null) return false
  if (Array.isArray(left) || Array.isArray(right)) {
    return Array.isArray(left) && Array.isArray(right) && sameArrayItems(left, right)
  }
  return sameOwnValues(left, right)
}

function inputsMatch(left: readonly unknown[], right: readonly unknown[]) {
  return (
    left.length === right.length && left.every((input, index) => looksEqual(input, right[index]))
  )
}

function remember<Value>(
  last: Remembered<Value> | undefined,
  inputs: readonly unknown[],
  compute: () => Value,
): Remembered<Value> {
  if (last !== undefined && inputsMatch(last.inputs, inputs)) return last
  const value = compute()
  const isUnchanged = last !== undefined && looksEqual(last.value, value)
  return { inputs, value: isUnchanged ? last.value : value }
}

function userAt(users: readonly User[], id: number): User {
  const user = users[id]
  if (user === undefined) throw new RangeError(`there is no user ${id}`)
  return user
}

function usersByIds(users: readonly User[], ids: readonly number[]) {
  return ids.map((id) => userAt(users, id))
}

function deriveAll(derive: Derive, state: State, last?: DerivedState): DerivedState {
  const { users, filter, sort, followedIds, selectedId, isLeaderboardOpen } = state
  const followedFilter = filter.isFollowedOnly ? followedIds : null
  const visibleIds = remember(last?.visibleIds, [users, filter, sort, followedFilter], () =>
    derive.visibleIds(users, () => followedIds, { filter, sort }),
  )
  const visibleUsers =
    last !== undefined && visibleIds === last.visibleIds
      ? last.visibleUsers
      : usersByIds(users, visibleIds.value)
  const followedUsers = remember(last?.followedUsers, [users, followedIds], () =>
    usersByIds(users, followedIds),
  )
  const selectedUser = users[selectedId]
  const isSelectedFollowed = followedIds.includes(selectedId)
  return {
    visibleIds,
    visibleUsers,
    visibleStats: remember(last?.visibleStats, [visibleUsers], () =>
      derive.visibleStats(visibleUsers),
    ),
    presenceCounts: remember(last?.presenceCounts, [users], () => derive.presenceCounts(users)),
    totalScore: remember(last?.totalScore, [users], () => derive.totalScore(users)),
    topIds: remember(last?.topIds, isLeaderboardOpen ? [true, users] : [false], () =>
      derive.topIds(isLeaderboardOpen, () => users),
    ),
    followedUsers,
    followedOnline: remember(last?.followedOnline, [followedUsers.value], () =>
      derive.followedOnline(followedUsers.value),
    ),
    selectedDetails: remember(last?.selectedDetails, [selectedUser, isSelectedFollowed], () =>
      derive.selectedDetails(selectedUser, isSelectedFollowed),
    ),
  }
}

function snapshotOf(state: State, derived: DerivedState): ReferenceSnapshot {
  return {
    state,
    visibleIds: derived.visibleIds.value,
    visibleStats: derived.visibleStats.value,
    presenceCounts: derived.presenceCounts.value,
    totalScore: derived.totalScore.value,
    topIds: derived.topIds.value,
    followedOnline: derived.followedOnline.value,
    selectedDetails: derived.selectedDetails.value,
  }
}

function withUser(state: State, id: number, change: (user: User) => User): State {
  const users = state.users.slice()
  users[id] = change(userAt(state.users, id))
  return { ...state, users }
}

function withFeature(state: State, id: number, change: (feature: Feature) => Feature): State {
  const feature = state.features[id]
  if (feature === undefined) throw new RangeError(`there is no feature ${id}`)
  const features = state.features.slice()
  features[id] = change(feature)
  return { ...state, features }
}

type UserEvent = BenchEventOf<'score' | 'presence'>
type FeatureEvent = BenchEventOf<'featureCounter' | 'requestStart' | 'requestDone'>
type ControlEvent = BenchEventOf<'filter' | 'sort' | 'select' | 'leaderboard' | 'clock' | 'unread'>

function isUserEvent(event: BenchEvent): event is UserEvent {
  return event.type === 'score' || event.type === 'presence'
}

function isFeatureEvent(event: BenchEvent): event is FeatureEvent {
  return (
    event.type === 'featureCounter' || event.type === 'requestStart' || event.type === 'requestDone'
  )
}

function changedUser(user: User, event: UserEvent): User {
  return event.type === 'score'
    ? { ...user, score: user.score + event.delta }
    : { ...user, presence: event.presence, score: event.score }
}

function changedFeature(feature: Feature, event: FeatureEvent): Feature {
  if (event.type === 'featureCounter') return { ...feature, counter: feature.counter + event.delta }
  if (event.type === 'requestStart') return { ...feature, status: 'loading' }
  return { ...feature, status: 'ready', data: event.data }
}

function followedAfter(followedIds: readonly number[], { id, isFollowed }: BenchEventOf<'follow'>) {
  const others = followedIds.filter((followedId) => followedId !== id)
  return isFollowed ? [...others, id] : others
}

function nextControls(state: State, event: ControlEvent): State {
  if (event.type === 'filter') return { ...state, filter: event.filter }
  if (event.type === 'sort') return { ...state, sort: event.sort }
  if (event.type === 'select') return { ...state, selectedId: event.id }
  if (event.type === 'leaderboard') return { ...state, isLeaderboardOpen: event.isOpen }
  if (event.type === 'clock') return { ...state, clockSeconds: event.seconds }
  return { ...state, unread: state.unread + event.delta }
}

function nextState(state: State, event: BenchEvent): State {
  if (isUserEvent(event)) return withUser(state, event.id, (user) => changedUser(user, event))
  if (isFeatureEvent(event)) {
    return withFeature(state, event.id, (feature) => changedFeature(feature, event))
  }
  if (event.type === 'follow') {
    return { ...state, followedIds: followedAfter(state.followedIds, event) }
  }
  return nextControls(state, event)
}

function groupByFeature(sideEffects: readonly SideEffect[]) {
  const groups = new Map<number, SideEffect[]>()
  for (const sideEffect of sideEffects) {
    const group = groups.get(sideEffect.featureId)
    if (group === undefined) groups.set(sideEffect.featureId, [sideEffect])
    else group.push(sideEffect)
  }
  return groups
}

export const createReferenceStore: CreateStore<ReferenceStore> = ({
  state,
  sideEffects,
  derive,
  runSideEffect,
}) => {
  const sideEffectsByFeature = groupByFeature(sideEffects)
  const listeners = new Set<() => void>()
  let derived = deriveAll(derive, state)
  let snapshot = snapshotOf(state, derived)

  function dispatch(event: BenchEvent) {
    const next = nextState(snapshot.state, event)
    derived = deriveAll(derive, next, derived)
    snapshot = snapshotOf(next, derived)
    if (event.type === 'requestDone') {
      for (const sideEffect of sideEffectsByFeature.get(event.id) ?? []) runSideEffect(sideEffect)
    }
    for (const listener of listeners) listener()
  }

  const handles: ReferenceStore = {
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    read: () => snapshot,
  }

  return { dispatch, handles, dispose: () => listeners.clear() }
}
