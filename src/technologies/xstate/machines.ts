import { assign, emit, setup } from 'xstate'
import type {
  BenchEvent,
  BenchEventOf,
  Feature,
  Filter,
  Presence,
  SortKey,
  State,
  User,
} from '../../kit/tech.ts'

export type BoardContext = Omit<State, 'features'>

export type FeatureEvent = BenchEventOf<'featureCounter' | 'requestStart' | 'requestDone'>
export type BoardEvent = Exclude<BenchEvent, FeatureEvent>

export function userWithId(users: readonly User[], id: number): User {
  const user = users[id]
  if (user === undefined) throw new RangeError(`there is no user ${id}`)
  return user
}

function changeUser(users: readonly User[], id: number, change: (user: User) => User) {
  return users.with(id, change(userWithId(users, id)))
}

function withFollowState(followedIds: readonly number[], id: number, isFollowed: boolean) {
  const othersFollowed = followedIds.filter((followedId) => followedId !== id)
  return isFollowed ? othersFollowed.concat(id) : othersFollowed
}

export const boardMachine = setup({
  types: {
    context: {} as BoardContext,
    events: {} as BoardEvent,
    input: {} as BoardContext,
  },
  actions: {
    addScore: assign(({ context }, { id, delta }: { id: number; delta: number }) => ({
      users: changeUser(context.users, id, (user) => ({ ...user, score: user.score + delta })),
    })),
    setPresence: assign(
      (
        { context },
        { id, presence, score }: { id: number; presence: Presence; score: number },
      ) => ({
        users: changeUser(context.users, id, (user) => ({ ...user, presence, score })),
      }),
    ),
    setFollowed: assign(({ context }, { id, isFollowed }: { id: number; isFollowed: boolean }) => ({
      followedIds: withFollowState(context.followedIds, id, isFollowed),
    })),
    setFilter: assign((_, { filter }: { filter: Filter }) => ({ filter })),
    setSort: assign((_, { sort }: { sort: SortKey }) => ({ sort })),
    select: assign((_, { id }: { id: number }) => ({ selectedId: id })),
    setLeaderboardOpen: assign((_, { isOpen }: { isOpen: boolean }) => ({
      isLeaderboardOpen: isOpen,
    })),
    setClock: assign((_, { seconds }: { seconds: number }) => ({ clockSeconds: seconds })),
    addUnread: assign(({ context }, { delta }: { delta: number }) => ({
      unread: context.unread + delta,
    })),
  },
}).createMachine({
  id: 'board',
  context: ({ input }) => input,
  on: {
    score: { actions: { type: 'addScore', params: ({ event }) => event } },
    presence: { actions: { type: 'setPresence', params: ({ event }) => event } },
    follow: { actions: { type: 'setFollowed', params: ({ event }) => event } },
    filter: { actions: { type: 'setFilter', params: ({ event }) => event } },
    sort: { actions: { type: 'setSort', params: ({ event }) => event } },
    select: { actions: { type: 'select', params: ({ event }) => event } },
    leaderboard: { actions: { type: 'setLeaderboardOpen', params: ({ event }) => event } },
    clock: { actions: { type: 'setClock', params: ({ event }) => event } },
    unread: { actions: { type: 'addUnread', params: ({ event }) => event } },
  },
})

export const featureMachine = setup({
  types: {
    context: {} as Feature,
    events: {} as FeatureEvent,
    input: {} as Feature,
    emitted: {} as { type: 'dataReady' },
  },
  actions: {
    addToCounter: assign(({ context }, { delta }: { delta: number }) => ({
      counter: context.counter + delta,
    })),
    startRequest: assign({ status: 'loading' as const }),
    finishRequest: assign((_, { data }: { data: number }) => ({ status: 'ready' as const, data })),
    announceDataReady: emit({ type: 'dataReady' as const }),
  },
}).createMachine({
  id: 'feature',
  context: ({ input }) => input,
  on: {
    featureCounter: { actions: { type: 'addToCounter', params: ({ event }) => event } },
    requestStart: { actions: 'startRequest' },
    requestDone: {
      actions: [{ type: 'finishRequest', params: ({ event }) => event }, 'announceDataReady'],
    },
  },
})
