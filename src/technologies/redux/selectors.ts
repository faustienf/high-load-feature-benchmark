import { createSelector } from '@reduxjs/toolkit'
import { shallowEqual } from 'react-redux'
import { featureBucket } from '../../kit/tech.ts'
import type { CardData, Derive, Feature, User } from '../../kit/tech.ts'
import { itemWithId } from './slices.ts'
import type { BoardState } from './slices.ts'

export type RootState = { board: BoardState; features: Feature[] }

export type Standing = { name: string; score: number }

const selectUsers = (state: RootState) => state.board.users
const selectFollowedIds = (state: RootState) => state.board.followedIds
export const selectFilter = (state: RootState) => state.board.filter
export const selectSort = (state: RootState) => state.board.sort
const selectIsLeaderboardOpen = (state: RootState) => state.board.isLeaderboardOpen
const selectSelectedUser = (state: RootState) => state.board.users[state.board.selectedId]
const selectIsSelectedFollowed = (state: RootState) =>
  state.board.followedIds.includes(state.board.selectedId)

export const selectUnread = (state: RootState) => state.board.unread
export const selectClockSeconds = (state: RootState) => state.board.clockSeconds

function usersWithIds(users: readonly User[], ids: readonly number[]) {
  return ids.map((id) => itemWithId(users, id))
}

export function cardOf({ board }: RootState, id: number): CardData {
  const { name, score, presence } = itemWithId(board.users, id)
  const isFollowed = board.followedIds.includes(id)
  return { name, score, presence, isFollowed, isSelected: board.selectedId === id }
}

export function standingOf({ board }: RootState, id: number): Standing {
  const { name, score } = itemWithId(board.users, id)
  return { name, score }
}

export function featureBucketOf({ features }: RootState, featureId: number) {
  return featureBucket(itemWithId(features, featureId).counter)
}

export function featureStatusOf({ features }: RootState, featureId: number) {
  return itemWithId(features, featureId).status
}

export function featureDataOf({ features }: RootState, featureId: number) {
  return itemWithId(features, featureId).data
}

export function createDerivedSelectors(derive: Derive) {
  const keepShallowEqualResult = { memoizeOptions: { resultEqualityCheck: shallowEqual } }
  const selectVisibleIds = createSelector(
    [selectUsers, selectFollowedIds, selectFilter, selectSort],
    (users, followedIds, filter, sort) =>
      derive.visibleIds(users, () => followedIds, { filter, sort }),
    keepShallowEqualResult,
  )
  const selectVisibleUsers = createSelector(
    [selectUsers, selectVisibleIds],
    usersWithIds,
    keepShallowEqualResult,
  )
  const selectFollowedUsers = createSelector(
    [selectUsers, selectFollowedIds],
    usersWithIds,
    keepShallowEqualResult,
  )
  return {
    visibleIds: selectVisibleIds,
    visibleStats: createSelector(
      [selectVisibleUsers],
      (visibleUsers) => derive.visibleStats(visibleUsers),
      keepShallowEqualResult,
    ),
    presenceCounts: createSelector(
      [selectUsers],
      (users) => derive.presenceCounts(users),
      keepShallowEqualResult,
    ),
    totalScore: createSelector([selectUsers], (users) => derive.totalScore(users)),
    topIds: createSelector(
      [selectIsLeaderboardOpen, selectUsers],
      (isOpen, users) => derive.topIds(isOpen, () => users),
      keepShallowEqualResult,
    ),
    followedOnline: createSelector([selectFollowedUsers], (followedUsers) =>
      derive.followedOnline(followedUsers),
    ),
    selectedDetails: createSelector(
      [selectSelectedUser, selectIsSelectedFollowed],
      (user, isFollowed) => derive.selectedDetails(user, isFollowed),
      keepShallowEqualResult,
    ),
  }
}

export type DerivedSelectors = ReturnType<typeof createDerivedSelectors>
