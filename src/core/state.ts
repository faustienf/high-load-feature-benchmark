import { createFeatures, getAppSize } from './appLoad.ts'
import { itemAt } from './itemAt.ts'
import { byAscending } from './byAscending.ts'
import type { Random } from './random.ts'
import type {
  BenchEventOf,
  BoardControls,
  EventType,
  Feature,
  Scenario,
  State,
  TickerData,
  User,
} from './types.ts'
import { createFollowedIds, createUsers } from './users.ts'

function createInitialControls(): BoardControls {
  return {
    selectedId: 0,
    isLeaderboardOpen: true,
    sort: 'score',
    filter: { minScore: 0, presence: 'all', isFollowedOnly: false },
  }
}

function createInitialTickers(): TickerData {
  return { unread: 0, clockSeconds: 0 }
}

export function createInitialState(
  boardRandom: Random,
  appRandom: Random,
  { userCount, scale }: Pick<Scenario, 'userCount' | 'scale'>,
): State {
  const features = createFeatures(appRandom, getAppSize(scale).features)
  const users = createUsers(boardRandom, userCount)
  const followedIds = createFollowedIds(boardRandom, userCount)
  return { users, followedIds, features, ...createInitialControls(), ...createInitialTickers() }
}

function updatedAt<Item>(items: readonly Item[], index: number, update: (item: Item) => Item) {
  const copy = items.slice()
  copy[index] = update(itemAt(items, index))
  return copy
}

function updateUser(state: State, id: number, update: (user: User) => User): State {
  return { ...state, users: updatedAt(state.users, id, update) }
}

function updateFeature(state: State, id: number, update: (feature: Feature) => Feature): State {
  return { ...state, features: updatedAt(state.features, id, update) }
}

function toggleFollowed(followedIds: readonly number[], id: number, isFollowed: boolean) {
  return isFollowed
    ? [...followedIds, id].sort(byAscending)
    : followedIds.filter((followedId) => followedId !== id)
}

type Reducers = {
  [Type in EventType]: (state: State, event: BenchEventOf<Type>) => State
}

const reducers: Reducers = {
  score: (state, { id, delta }) =>
    updateUser(state, id, (user) => ({ ...user, score: user.score + delta })),
  presence: (state, { id, presence, score }) =>
    updateUser(state, id, (user) => ({ ...user, presence, score })),
  follow: (state, { id, isFollowed }) => ({
    ...state,
    followedIds: toggleFollowed(state.followedIds, id, isFollowed),
  }),
  filter: (state, { filter }) => ({ ...state, filter }),
  sort: (state, { sort }) => ({ ...state, sort }),
  select: (state, { id }) => ({ ...state, selectedId: id }),
  leaderboard: (state, { isOpen }) => ({ ...state, isLeaderboardOpen: isOpen }),
  clock: (state, { seconds }) => ({ ...state, clockSeconds: seconds }),
  unread: (state, { delta }) => ({ ...state, unread: state.unread + delta }),
  featureCounter: (state, { id, delta }) =>
    updateFeature(state, id, (feature) => ({ ...feature, counter: feature.counter + delta })),
  requestStart: (state, { id }) =>
    updateFeature(state, id, (feature) => ({ ...feature, status: 'loading' })),
  requestDone: (state, { id, data }) =>
    updateFeature(state, id, (feature) => ({ ...feature, status: 'ready', data })),
}

export function applyEvent<Type extends EventType>(state: State, event: BenchEventOf<Type>): State {
  const reduce: (state: State, event: BenchEventOf<Type>) => State = reducers[event.type]
  return reduce(state, event)
}

export function replayEvents(
  initialState: State,
  events: readonly { event: BenchEventOf<EventType> }[],
  count = events.length,
): State {
  let state = initialState
  for (let index = 0; index < count; index += 1) {
    state = applyEvent(state, itemAt(events, index).event)
  }
  return state
}
