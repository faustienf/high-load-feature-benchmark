import type {
  DerivedName,
  Filter,
  PresenceCounts,
  SelectedDetails,
  SortKey,
  User,
  VisibleStats,
} from './types.ts'
import { isOnline } from './users.ts'

export const topCount = 5

export type VisibleView = {
  filter: Filter
  sort: SortKey
}

function byScoreDescending(left: User, right: User) {
  return right.score - left.score || left.id - right.id
}

function byName(left: User, right: User) {
  if (left.name !== right.name) return left.name < right.name ? -1 : 1
  return left.id - right.id
}

const userOrders: Readonly<Record<SortKey, (left: User, right: User) => number>> = {
  score: byScoreDescending,
  name: byName,
}

function passesFilter(user: User, filter: Filter, followed: ReadonlySet<number> | null) {
  if (filter.presence !== 'all' && user.presence !== filter.presence) return false
  if (user.score < filter.minScore) return false
  return followed === null || followed.has(user.id)
}

function toIds(users: readonly User[]) {
  return users.map((user) => user.id)
}

function sumScores(users: readonly User[]) {
  let total = 0
  for (const user of users) total += user.score
  return total
}

function readFollowedWhenNeeded(filter: Filter, readFollowedIds: () => readonly number[]) {
  return filter.isFollowedOnly ? new Set(readFollowedIds()) : null
}

export function computeVisibleIds(
  users: readonly User[],
  readFollowedIds: () => readonly number[],
  view: VisibleView,
): number[] {
  const followed = readFollowedWhenNeeded(view.filter, readFollowedIds)
  const matching = users.filter((user) => passesFilter(user, view.filter, followed))
  return toIds(matching.sort(userOrders[view.sort]))
}

export function computeVisibleStats(visibleUsers: readonly User[]): VisibleStats {
  const count = visibleUsers.length
  if (count === 0) return { count, averageScore: 0 }
  return { count, averageScore: Math.round(sumScores(visibleUsers) / count) }
}

export function computePresenceCounts(users: readonly User[]): PresenceCounts {
  const counts: PresenceCounts = { available: 0, away: 0, offline: 0 }
  for (const user of users) counts[user.presence] += 1
  return counts
}

export function computeTotalScore(users: readonly User[]) {
  return sumScores(users)
}

export function computeTopIds(isOpen: boolean, readUsers: () => readonly User[]): number[] {
  if (!isOpen) return []
  const ranked = readUsers().filter(isOnline).sort(byScoreDescending)
  return toIds(ranked.slice(0, topCount))
}

export function computeFollowedOnline(followedUsers: readonly User[]) {
  return followedUsers.filter(isOnline).length
}

export function computeSelectedDetails(
  user: User | undefined,
  isFollowed: boolean,
): SelectedDetails | null {
  if (user === undefined) return null
  const { id, name, score, presence } = user
  return { id, name, score, presence, isFollowed }
}

export type Derive = {
  visibleIds: typeof computeVisibleIds
  visibleStats: typeof computeVisibleStats
  presenceCounts: typeof computePresenceCounts
  totalScore: typeof computeTotalScore
  topIds: typeof computeTopIds
  followedOnline: typeof computeFollowedOnline
  selectedDetails: typeof computeSelectedDetails
}

export type DeriveRunner = <Result>(name: DerivedName, compute: () => Result) => Result

export function createDerive(run: DeriveRunner): Derive {
  return {
    visibleIds: (users, readFollowedIds, view) =>
      run('visibleIds', () => computeVisibleIds(users, readFollowedIds, view)),
    visibleStats: (visibleUsers) => run('visibleStats', () => computeVisibleStats(visibleUsers)),
    presenceCounts: (users) => run('presenceCounts', () => computePresenceCounts(users)),
    totalScore: (users) => run('totalScore', () => computeTotalScore(users)),
    topIds: (isOpen, readUsers) => run('topIds', () => computeTopIds(isOpen, readUsers)),
    followedOnline: (followedUsers) =>
      run('followedOnline', () => computeFollowedOnline(followedUsers)),
    selectedDetails: (user, isFollowed) =>
      run('selectedDetails', () => computeSelectedDetails(user, isFollowed)),
  }
}

export function countDerive(onRecompute: (name: DerivedName) => void): Derive {
  return createDerive((name, compute) => {
    onRecompute(name)
    return compute()
  })
}
