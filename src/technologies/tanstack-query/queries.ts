import { queryOptions, skipToken } from '@tanstack/react-query'
import type { UseQueryResult } from '@tanstack/react-query'
import { featureBucket } from '../../kit/tech.ts'
import type {
  CardData,
  Derive,
  Feature,
  FeatureStatus,
  PresenceCounts,
  SelectedDetails,
  State,
  User,
  VisibleStats,
} from '../../kit/tech.ts'

export type BoardData = Pick<
  State,
  'users' | 'followedIds' | 'filter' | 'sort' | 'selectedId' | 'isLeaderboardOpen'
>

export type Standing = { name: string; score: number }

type VisibleInputs = Pick<BoardData, 'users' | 'followedIds' | 'filter' | 'sort'>

type SelectionInputs = { user: User | undefined; isFollowed: boolean }

type LeaderboardInputs = { isOpen: boolean; users: readonly User[] }

type Combined<Data, Value> = {
  readonly queries: readonly [ReturnType<typeof boardSliceQuery<Data>>]
  readonly combine: (results: [UseQueryResult<Data>]) => Value
}

export function itemAt<Item>(items: readonly Item[], id: number): Item {
  const item = items[id]
  if (item === undefined) throw new RangeError(`there is no item with id ${id}`)
  return item
}

export function dataOf<Data>({ data }: { data: Data | undefined }): Data {
  if (data === undefined) throw new Error('a query was read before its data was set')
  return data
}

export function boardQuery() {
  return queryOptions<BoardData>({ queryKey: ['board'], queryFn: skipToken })
}

export function boardSliceQuery<Slice>(select: (board: BoardData) => Slice) {
  return queryOptions<BoardData, Error, Slice>({ ...boardQuery(), select })
}

export function clockQuery() {
  return queryOptions<number>({ queryKey: ['clock'], queryFn: skipToken })
}

export function unreadQuery() {
  return queryOptions<number>({ queryKey: ['unread'], queryFn: skipToken })
}

export function featureQuery(id: number) {
  return queryOptions<Feature>({ queryKey: ['feature', id], queryFn: skipToken })
}

export function featureSliceQuery<Slice>(id: number, select: (feature: Feature) => Slice) {
  return queryOptions<Feature, Error, Slice>({ ...featureQuery(id), select })
}

export function cardOf({ users, followedIds, selectedId }: BoardData, id: number): CardData {
  const { name, score, presence } = itemAt(users, id)
  return {
    name,
    score,
    presence,
    isFollowed: followedIds.includes(id),
    isSelected: selectedId === id,
  }
}

export function standingOf({ users }: BoardData, id: number): Standing {
  const { name, score } = itemAt(users, id)
  return { name, score }
}

export function bucketOf({ counter }: Feature): number {
  return featureBucket(counter)
}

export function statusOf({ status }: Feature): FeatureStatus {
  return status
}

export function dataFieldOf({ data }: Feature): number {
  return data
}

function usersOf({ users }: BoardData): readonly User[] {
  return users
}

function usersWithIds(users: readonly User[], ids: readonly number[]): User[] {
  return ids.map((id) => itemAt(users, id))
}

function visibleInputsOf({ users, followedIds, filter, sort }: BoardData): VisibleInputs {
  return { users, followedIds, filter, sort }
}

function followedUsersOf({ users, followedIds }: BoardData): User[] {
  return usersWithIds(users, followedIds)
}

function leaderboardInputsOf({ isLeaderboardOpen, users }: BoardData): LeaderboardInputs {
  return { isOpen: isLeaderboardOpen, users }
}

function selectionInputsOf({ users, followedIds, selectedId }: BoardData): SelectionInputs {
  return { user: users[selectedId], isFollowed: followedIds.includes(selectedId) }
}

function combineOne<Data, Value>(
  select: (board: BoardData) => Data,
  compute: (data: Data) => Value,
): Combined<Data, Value> {
  return {
    queries: [boardSliceQuery(select)],
    combine: ([result]) => compute(dataOf(result)),
  }
}

export function createDerivedQueries(derive: Derive) {
  const visibleIdsOf = ({ users, followedIds, filter, sort }: VisibleInputs) =>
    derive.visibleIds(users, () => followedIds, { filter, sort })
  const visibleUsersOf = (board: BoardData) =>
    usersWithIds(board.users, visibleIdsOf(visibleInputsOf(board)))

  return {
    visibleIds: combineOne(visibleInputsOf, visibleIdsOf),
    visibleStats: combineOne(visibleUsersOf, (visibleUsers): VisibleStats =>
      derive.visibleStats(visibleUsers),
    ),
    presenceCounts: combineOne(usersOf, (users): PresenceCounts => derive.presenceCounts(users)),
    totalScore: combineOne(usersOf, (users) => derive.totalScore(users)),
    followedOnline: combineOne(followedUsersOf, (followedUsers) =>
      derive.followedOnline(followedUsers),
    ),
    selectedDetails: combineOne(selectionInputsOf, ({ user, isFollowed }): SelectedDetails | null =>
      derive.selectedDetails(user, isFollowed),
    ),
    topIds: combineOne(leaderboardInputsOf, ({ isOpen, users }) =>
      derive.topIds(isOpen, () => users),
    ),
  }
}

export type DerivedQueries = ReturnType<typeof createDerivedQueries>
