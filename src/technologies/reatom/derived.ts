import { computed, withMemo } from '@reatom/core'
import type { Atom, Computed } from '@reatom/core'
import type { Derive, DerivedName, User } from '../../kit/tech.ts'
import { cellAt } from './cells.ts'
import type { BoardCells, UserCell } from './cells.ts'

export type DerivedAtoms = {
  readonly [Name in DerivedName]: Computed<ReturnType<Derive[Name]>>
}

type Roster = Computed<readonly User[]>

function recordsAt(users: readonly UserCell[], ids: readonly number[]): User[] {
  return ids.map((id) => cellAt(users, id).record())
}

function rosterOf(users: readonly UserCell[]): Roster {
  return computed(() => users.map((cell) => cell.record()))
}

function visibleIdsOf(roster: Roster, board: BoardCells, derive: Derive) {
  const { followedIds, filter, sort } = board
  const readFollowedIds = () => followedIds()
  return computed(() => {
    const view = { filter: filter(), sort: sort() }
    return derive.visibleIds(roster(), readFollowedIds, view)
  }).extend(withMemo())
}

function visibleStatsOf(
  users: readonly UserCell[],
  visibleIds: Computed<number[]>,
  derive: Derive,
) {
  return computed(() => derive.visibleStats(recordsAt(users, visibleIds()))).extend(withMemo())
}

function presenceCountsOf(roster: Roster, derive: Derive) {
  return computed(() => derive.presenceCounts(roster())).extend(withMemo())
}

function totalScoreOf(roster: Roster, derive: Derive) {
  return computed(() => derive.totalScore(roster()))
}

function topIdsOf(roster: Roster, isLeaderboardOpen: Atom<boolean>, derive: Derive) {
  const readRoster = () => roster()
  return computed(() => derive.topIds(isLeaderboardOpen(), readRoster)).extend(withMemo())
}

function followedOnlineOf(
  users: readonly UserCell[],
  followedIds: Atom<readonly number[]>,
  derive: Derive,
) {
  return computed(() => derive.followedOnline(recordsAt(users, followedIds())))
}

function selectedDetailsOf(board: BoardCells, derive: Derive) {
  const { users, followedIds, selectedId } = board
  const isSelectionFollowed = computed(() => followedIds().includes(selectedId()))
  return computed(() => {
    const record = users[selectedId()]?.record()
    return derive.selectedDetails(record, isSelectionFollowed())
  }).extend(withMemo())
}

export function createDerivedAtoms(board: BoardCells, derive: Derive): DerivedAtoms {
  const roster = rosterOf(board.users)
  const visibleIds = visibleIdsOf(roster, board, derive)
  return {
    visibleIds,
    visibleStats: visibleStatsOf(board.users, visibleIds, derive),
    presenceCounts: presenceCountsOf(roster, derive),
    totalScore: totalScoreOf(roster, derive),
    topIds: topIdsOf(roster, board.isLeaderboardOpen, derive),
    followedOnline: followedOnlineOf(board.users, board.followedIds, derive),
    selectedDetails: selectedDetailsOf(board, derive),
  }
}
