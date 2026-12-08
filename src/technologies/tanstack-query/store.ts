import { QueryClient, QueryObserver, defaultScheduler, notifyManager } from '@tanstack/react-query'
import type {
  BenchEvent,
  BenchEventOf,
  CreateStore,
  DeferredWork,
  Feature,
  SideEffect,
  User,
} from '../../kit/tech.ts'
import {
  boardQuery,
  clockQuery,
  createDerivedQueries,
  dataFieldOf,
  featureQuery,
  featureSliceQuery,
  itemAt,
  unreadQuery,
} from './queries.ts'
import type { BoardData, DerivedQueries } from './queries.ts'

export type TanstackQueryHandles = {
  readonly client: QueryClient
  readonly derived: DerivedQueries
}

type UserEvent = BenchEventOf<'score' | 'presence'>
type FeatureEvent = BenchEventOf<'featureCounter' | 'requestStart' | 'requestDone'>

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

function requireValue<Value>(value: Value | undefined): Value {
  if (value === undefined) throw new Error('the query cache has no data for this event')
  return value
}

function updateBoard(client: QueryClient, change: (board: BoardData) => BoardData) {
  client.setQueryData(boardQuery().queryKey, (board) => change(requireValue(board)))
}

function updateFeature(client: QueryClient, event: FeatureEvent) {
  client.setQueryData(featureQuery(event.id).queryKey, (feature) =>
    changedFeature(requireValue(feature), event),
  )
}

function applyEvent(client: QueryClient, event: BenchEvent) {
  switch (event.type) {
    case 'score':
    case 'presence':
      return updateBoard(client, (board) => ({
        ...board,
        users: board.users.with(event.id, changedUser(itemAt(board.users, event.id), event)),
      }))
    case 'follow':
      return updateBoard(client, (board) => ({
        ...board,
        followedIds: followedAfter(board.followedIds, event),
      }))
    case 'filter':
      return updateBoard(client, (board) => ({ ...board, filter: event.filter }))
    case 'sort':
      return updateBoard(client, (board) => ({ ...board, sort: event.sort }))
    case 'select':
      return updateBoard(client, (board) => ({ ...board, selectedId: event.id }))
    case 'leaderboard':
      return updateBoard(client, (board) => ({ ...board, isLeaderboardOpen: event.isOpen }))
    case 'clock':
      return client.setQueryData(clockQuery().queryKey, event.seconds)
    case 'unread':
      return client.setQueryData(
        unreadQuery().queryKey,
        (unread) => requireValue(unread) + event.delta,
      )
    case 'featureCounter':
    case 'requestStart':
    case 'requestDone':
      return updateFeature(client, event)
  }
}

function runWhenDataChanges(
  client: QueryClient,
  sideEffect: SideEffect,
  runSideEffect: (sideEffect: SideEffect) => void,
) {
  const observer = new QueryObserver(client, {
    ...featureSliceQuery(sideEffect.featureId, dataFieldOf),
    notifyOnChangeProps: ['data'],
  })
  return observer.subscribe(() => runSideEffect(sideEffect))
}

function scheduleThroughHarness(deferred: DeferredWork) {
  notifyManager.setScheduler((callback) => defaultScheduler(deferred.capture(callback)))
}

export const createTanstackQueryStore: CreateStore<TanstackQueryHandles> = ({
  state,
  sideEffects,
  derive,
  runSideEffect,
  deferred,
}) => {
  const { users, followedIds, filter, sort, selectedId, isLeaderboardOpen, features } = state
  const client = new QueryClient()
  const board = { users, followedIds, filter, sort, selectedId, isLeaderboardOpen }
  client.setQueryData(boardQuery().queryKey, board)
  client.setQueryData(clockQuery().queryKey, state.clockSeconds)
  client.setQueryData(unreadQuery().queryKey, state.unread)
  for (const feature of features) client.setQueryData(featureQuery(feature.id).queryKey, feature)
  scheduleThroughHarness(deferred)
  const unsubscribes = sideEffects.map((sideEffect) =>
    runWhenDataChanges(client, sideEffect, runSideEffect),
  )

  function dispose() {
    for (const unsubscribe of unsubscribes) unsubscribe()
    client.clear()
    notifyManager.setScheduler(defaultScheduler)
  }

  return {
    dispatch: (event) => applyEvent(client, event),
    handles: { client, derived: createDerivedQueries(derive) },
    dispose,
  }
}
