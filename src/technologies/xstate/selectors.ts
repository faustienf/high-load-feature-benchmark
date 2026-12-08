import type { SnapshotFrom } from 'xstate'
import { featureBucket } from '../../kit/tech.ts'
import type { Derive, User } from '../../kit/tech.ts'
import { userWithId } from './machines.ts'
import type { boardMachine, featureMachine } from './machines.ts'

export type BoardSnapshot = SnapshotFrom<typeof boardMachine>
type FeatureSnapshot = SnapshotFrom<typeof featureMachine>

function pickUsers(users: readonly User[], ids: readonly number[]) {
  return ids.map((id) => userWithId(users, id))
}

export function createDerivedSelectors(derive: Derive) {
  function selectVisibleIds({ context }: BoardSnapshot) {
    return derive.visibleIds(context.users, () => context.followedIds, context)
  }

  return {
    visibleIds: selectVisibleIds,
    visibleStats: (snapshot: BoardSnapshot) =>
      derive.visibleStats(pickUsers(snapshot.context.users, selectVisibleIds(snapshot))),
    presenceCounts: ({ context }: BoardSnapshot) => derive.presenceCounts(context.users),
    totalScore: ({ context }: BoardSnapshot) => derive.totalScore(context.users),
    topIds: ({ context }: BoardSnapshot) =>
      derive.topIds(context.isLeaderboardOpen, () => context.users),
    followedOnline: ({ context }: BoardSnapshot) =>
      derive.followedOnline(pickUsers(context.users, context.followedIds)),
    selectedDetails: ({ context }: BoardSnapshot) =>
      derive.selectedDetails(
        context.users[context.selectedId],
        context.followedIds.includes(context.selectedId),
      ),
  }
}

export type DerivedSelectors = ReturnType<typeof createDerivedSelectors>

export function selectUnread({ context }: BoardSnapshot) {
  return context.unread
}

export function selectClockSeconds({ context }: BoardSnapshot) {
  return context.clockSeconds
}

export function selectFilterBar({ context }: BoardSnapshot) {
  return { filter: context.filter, sort: context.sort }
}

export function selectCard({ context }: BoardSnapshot, id: number) {
  const { name, score, presence } = userWithId(context.users, id)
  return {
    name,
    score,
    presence,
    isFollowed: context.followedIds.includes(id),
    isSelected: context.selectedId === id,
  }
}

export function selectLeaderboardRow({ context }: BoardSnapshot, id: number) {
  const { name, score } = userWithId(context.users, id)
  return { name, score }
}

export function selectFeatureBucket({ context }: FeatureSnapshot) {
  return featureBucket(context.counter)
}

export function selectFeatureStatus({ context }: FeatureSnapshot) {
  return context.status
}

export function selectFeatureData({ context }: FeatureSnapshot) {
  return context.data
}
