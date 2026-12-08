import { computed } from 'nanostores'
import type { ReadableAtom } from 'nanostores'
import { shallowEqual } from '../../kit/tech.ts'
import type { Derive, PresenceCounts, SelectedDetails, User, VisibleStats } from '../../kit/tech.ts'
import { storesAt } from './stores.ts'
import type { BoardStores, UserStores } from './stores.ts'

export type DerivedStores = {
  readonly visibleIds: ReadableAtom<number[]>
  readonly visibleStats: ReadableAtom<VisibleStats>
  readonly presenceCounts: ReadableAtom<PresenceCounts>
  readonly totalScore: ReadableAtom<number>
  readonly topIds: ReadableAtom<number[]>
  readonly followedOnline: ReadableAtom<number>
  readonly selectedDetailsOf: readonly ReadableAtom<SelectedDetails | null>[]
}

type Roster = ReadableAtom<User[]>

function usersWithIds(users: readonly User[], ids: readonly number[]): User[] {
  return ids.map((id) => storesAt(users, id))
}

function rosterOf(users: readonly UserStores[]): Roster {
  return computed(
    users.map(({ record }) => record),
    (...records) => records,
  )
}

function visibleIdsOf(roster: Roster, board: BoardStores, derive: Derive) {
  const { followedIds, filter, sort } = board
  const visibleIds = computed(
    [roster, followedIds, filter, sort],
    (users, followed, current, order) =>
      derive.visibleIds(users, () => followed, { filter: current, sort: order }),
  )
  visibleIds.eq = shallowEqual
  return visibleIds
}

function visibleStatsOf(roster: Roster, visibleIds: ReadableAtom<number[]>, derive: Derive) {
  const visibleUsers = computed([roster, visibleIds], usersWithIds)
  visibleUsers.eq = shallowEqual
  const visibleStats = computed(visibleUsers, (users) => derive.visibleStats(users))
  visibleStats.eq = shallowEqual
  return visibleStats
}

function presenceCountsOf(roster: Roster, derive: Derive) {
  const presenceCounts = computed(roster, (users) => derive.presenceCounts(users))
  presenceCounts.eq = shallowEqual
  return presenceCounts
}

function topIdsOf(roster: Roster, board: BoardStores, derive: Derive) {
  const topIds = computed([board.isLeaderboardOpen, roster], (isOpen, users) =>
    derive.topIds(isOpen, () => users),
  )
  topIds.eq = shallowEqual
  return topIds
}

function followedOnlineOf(roster: Roster, board: BoardStores, derive: Derive) {
  const followedUsers = computed([roster, board.followedIds], usersWithIds)
  followedUsers.eq = shallowEqual
  return computed(followedUsers, (users) => derive.followedOnline(users))
}

function selectedDetailsOf({ record, isFollowed }: UserStores, derive: Derive) {
  const selectedDetails = computed([record, isFollowed], (user, isUserFollowed) =>
    derive.selectedDetails(user, isUserFollowed),
  )
  selectedDetails.eq = shallowEqual
  return selectedDetails
}

export function createDerivedStores(board: BoardStores, derive: Derive): DerivedStores {
  const roster = rosterOf(board.users)
  const visibleIds = visibleIdsOf(roster, board, derive)
  return {
    visibleIds,
    visibleStats: visibleStatsOf(roster, visibleIds, derive),
    presenceCounts: presenceCountsOf(roster, derive),
    totalScore: computed(roster, (users) => derive.totalScore(users)),
    topIds: topIdsOf(roster, board, derive),
    followedOnline: followedOnlineOf(roster, board, derive),
    selectedDetailsOf: board.users.map((user) => selectedDetailsOf(user, derive)),
  }
}
