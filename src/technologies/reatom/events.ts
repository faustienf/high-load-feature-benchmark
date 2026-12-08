import type { BenchEvent, BenchEventOf, EventType, User } from '../../kit/tech.ts'
import { cellAt } from './cells.ts'
import type { BoardCells, FeatureCell, UserCell } from './cells.ts'

type WritersOf<Types extends EventType> = {
  readonly [Type in Types]: (event: BenchEventOf<Type>) => void
}

type UserEventType = 'score' | 'presence'
type FeatureEventType = 'featureCounter' | 'requestStart' | 'requestDone'
type BoardEventType = Exclude<EventType, UserEventType | FeatureEventType>

function userWriters(users: readonly UserCell[]): WritersOf<UserEventType> {
  const update = (id: number, next: (user: User) => User) => cellAt(users, id).record.set(next)
  return {
    score: ({ id, delta }) => update(id, (user) => ({ ...user, score: user.score + delta })),
    presence: ({ id, presence, score }) => update(id, (user) => ({ ...user, presence, score })),
  }
}

function nextFollowedIds(followedIds: readonly number[], id: number, isFollowed: boolean) {
  const others = followedIds.filter((followedId) => followedId !== id)
  return isFollowed ? [...others, id] : others
}

function boardWriters(board: BoardCells): WritersOf<BoardEventType> {
  return {
    follow: ({ id, isFollowed }) =>
      board.followedIds.set((followedIds) => nextFollowedIds(followedIds, id, isFollowed)),
    filter: ({ filter }) => board.filter.set(filter),
    sort: ({ sort }) => board.sort.set(sort),
    select: ({ id }) => board.selectedId.set(id),
    leaderboard: ({ isOpen }) => board.isLeaderboardOpen.set(isOpen),
    clock: ({ seconds }) => board.clockSeconds.set(seconds),
    unread: ({ delta }) => board.unread.set((count) => count + delta),
  }
}

function featureWriters(features: readonly FeatureCell[]): WritersOf<FeatureEventType> {
  return {
    featureCounter: ({ id, delta }) => cellAt(features, id).counter.set((count) => count + delta),
    requestStart: ({ id }) => cellAt(features, id).status.set('loading'),
    requestDone: ({ id, data }) => {
      const feature = cellAt(features, id)
      feature.status.set('ready')
      feature.data.set(data)
    },
  }
}

function write<Type extends EventType>(writers: WritersOf<EventType>, event: BenchEventOf<Type>) {
  const writeOne: (event: BenchEventOf<Type>) => void = writers[event.type]
  writeOne(event)
}

export function createEventWriter(board: BoardCells, features: readonly FeatureCell[]) {
  const writers: WritersOf<EventType> = {
    ...userWriters(board.users),
    ...boardWriters(board),
    ...featureWriters(features),
  }
  return (event: BenchEvent) => write(writers, event)
}
