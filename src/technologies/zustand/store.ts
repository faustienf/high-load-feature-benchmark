import { createStore } from 'zustand/vanilla'
import type { StoreApi } from 'zustand/vanilla'
import type {
  BenchEvent,
  BenchEventOf,
  CreateStore,
  Derive,
  Feature,
  Filter,
  Presence,
  SideEffect,
  SortKey,
  State,
  User,
} from '../../kit/tech.ts'

export type BoardData = Omit<State, 'features'>

type BoardActions = {
  addScore(id: number, delta: number): void
  setPresence(id: number, presence: Presence, score: number): void
  setFollowed(id: number, isFollowed: boolean): void
  setFilter(filter: Filter): void
  setSort(sort: SortKey): void
  select(id: number): void
  setLeaderboardOpen(isOpen: boolean): void
  setClock(seconds: number): void
  addUnread(delta: number): void
}

export type BoardState = BoardData & BoardActions

type FeatureActions = {
  addToCounter(delta: number): void
  startRequest(): void
  finishRequest(data: number): void
}

export type FeatureState = Feature & FeatureActions

export type ZustandHandles = {
  board: StoreApi<BoardState>
  features: readonly StoreApi<FeatureState>[]
  derive: Derive
}

type FeatureEvent = BenchEventOf<'featureCounter' | 'requestStart' | 'requestDone'>
type BoardEvent = Exclude<BenchEvent, FeatureEvent>

export function userWithId(users: readonly User[], id: number): User {
  const user = users[id]
  if (user === undefined) throw new RangeError(`there is no user ${id}`)
  return user
}

export function featureStoreOf<Store>(stores: readonly Store[], id: number): Store {
  const store = stores[id]
  if (store === undefined) throw new RangeError(`there is no feature ${id}`)
  return store
}

function changeUser(users: readonly User[], id: number, change: (user: User) => User) {
  return users.with(id, change(userWithId(users, id)))
}

function withFollowState(followedIds: readonly number[], id: number, isFollowed: boolean) {
  const othersFollowed = followedIds.filter((followedId) => followedId !== id)
  return isFollowed ? othersFollowed.concat(id) : othersFollowed
}

function createBoardStore(data: BoardData) {
  return createStore<BoardState>()((set) => ({
    ...data,
    addScore: (id, delta) =>
      set(({ users }) => ({
        users: changeUser(users, id, (user) => ({ ...user, score: user.score + delta })),
      })),
    setPresence: (id, presence, score) =>
      set(({ users }) => ({
        users: changeUser(users, id, (user) => ({ ...user, presence, score })),
      })),
    setFollowed: (id, isFollowed) =>
      set(({ followedIds }) => ({ followedIds: withFollowState(followedIds, id, isFollowed) })),
    setFilter: (filter) => set({ filter }),
    setSort: (sort) => set({ sort }),
    select: (selectedId) => set({ selectedId }),
    setLeaderboardOpen: (isLeaderboardOpen) => set({ isLeaderboardOpen }),
    setClock: (clockSeconds) => set({ clockSeconds }),
    addUnread: (delta) => set(({ unread }) => ({ unread: unread + delta })),
  }))
}

function createFeatureStore(feature: Feature) {
  return createStore<FeatureState>()((set) => ({
    ...feature,
    addToCounter: (delta) => set(({ counter }) => ({ counter: counter + delta })),
    startRequest: () => set({ status: 'loading' }),
    finishRequest: (data) => set({ status: 'ready', data }),
  }))
}

function isFeatureEvent(event: BenchEvent): event is FeatureEvent {
  return (
    event.type === 'featureCounter' || event.type === 'requestStart' || event.type === 'requestDone'
  )
}

function sendToFeature(feature: FeatureActions, event: FeatureEvent) {
  if (event.type === 'featureCounter') feature.addToCounter(event.delta)
  else if (event.type === 'requestStart') feature.startRequest()
  else feature.finishRequest(event.data)
}

function sendToBoard(board: BoardActions, event: BoardEvent) {
  switch (event.type) {
    case 'score':
      return board.addScore(event.id, event.delta)
    case 'presence':
      return board.setPresence(event.id, event.presence, event.score)
    case 'follow':
      return board.setFollowed(event.id, event.isFollowed)
    case 'filter':
      return board.setFilter(event.filter)
    case 'sort':
      return board.setSort(event.sort)
    case 'select':
      return board.select(event.id)
    case 'leaderboard':
      return board.setLeaderboardOpen(event.isOpen)
    case 'clock':
      return board.setClock(event.seconds)
    case 'unread':
      return board.addUnread(event.delta)
  }
}

function runWhenDataChanges(
  feature: StoreApi<FeatureState>,
  sideEffect: SideEffect,
  runSideEffect: (sideEffect: SideEffect) => void,
) {
  return feature.subscribe((current, before) => {
    if (current.data !== before.data) runSideEffect(sideEffect)
  })
}

export const createZustandStore: CreateStore<ZustandHandles> = ({
  state,
  sideEffects,
  derive,
  runSideEffect,
}) => {
  const { features, ...boardData } = state
  const board = createBoardStore(boardData)
  const featureStores = features.map((feature) => createFeatureStore(feature))
  const unsubscribes = sideEffects.map((sideEffect) =>
    runWhenDataChanges(
      featureStoreOf(featureStores, sideEffect.featureId),
      sideEffect,
      runSideEffect,
    ),
  )

  function dispatch(event: BenchEvent) {
    if (isFeatureEvent(event)) {
      sendToFeature(featureStoreOf(featureStores, event.id).getState(), event)
    } else {
      sendToBoard(board.getState(), event)
    }
  }

  function dispose() {
    for (const unsubscribe of unsubscribes) unsubscribe()
  }

  return { dispatch, handles: { board, features: featureStores, derive }, dispose }
}
