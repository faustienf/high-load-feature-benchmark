import { atom } from 'jotai'
import type { Atom, Getter } from 'jotai'
import { selectAtom } from 'jotai/utils'
import { shallowEqual } from '../../kit/tech.ts'
import type { Derive, DerivedName, Presence, User } from '../../kit/tech.ts'
import { atomsAt } from './atoms.ts'
import type { BoardAtoms, UserAtoms } from './atoms.ts'

export type DerivedAtoms = {
  readonly [Name in DerivedName]: Atom<ReturnType<Derive[Name]>>
}

export type MetricFieldAtoms = {
  readonly presenceCounts: { readonly [Kind in Presence]: Atom<number> }
  readonly visibleCount: Atom<number>
  readonly visibleAverageScore: Atom<number>
}

type Roster = Atom<readonly User[]>

type Ids = number[]

function selectWholeList(ids: Ids): Ids {
  return ids
}

function keepEqualIds(ids: Atom<Ids>): Atom<Ids> {
  return selectAtom(ids, selectWholeList, shallowEqual)
}

function readPicked(get: Getter, users: readonly UserAtoms[], ids: readonly number[]): User[] {
  return ids.map((id) => get(atomsAt(users, id).record))
}

function rosterOf(users: readonly UserAtoms[]): Roster {
  return atom((get) => users.map(({ record }) => get(record)))
}

function visibleIdsOf(roster: Roster, board: BoardAtoms, derive: Derive) {
  const { followedIds, filter, sort } = board
  const visibleIds = atom((get) => {
    const view = { filter: get(filter), sort: get(sort) }
    return derive.visibleIds(get(roster), () => get(followedIds), view)
  })
  return keepEqualIds(visibleIds)
}

function visibleStatsOf(users: readonly UserAtoms[], visibleIds: Atom<Ids>, derive: Derive) {
  return atom((get) => derive.visibleStats(readPicked(get, users, get(visibleIds))))
}

function topIdsOf(roster: Roster, board: BoardAtoms, derive: Derive) {
  const { isLeaderboardOpen } = board
  const topIds = atom((get) => derive.topIds(get(isLeaderboardOpen), () => get(roster)))
  return keepEqualIds(topIds)
}

function followedOnlineOf(board: BoardAtoms, derive: Derive) {
  const { users, followedIds } = board
  return atom((get) => derive.followedOnline(readPicked(get, users, get(followedIds))))
}

function selectedDetailsOf(board: BoardAtoms, derive: Derive) {
  const { users, followedIds, selectedId } = board
  const isSelectionFollowed = atom((get) => get(followedIds).includes(get(selectedId)))
  return atom((get) => {
    const selected = users[get(selectedId)]
    const user = selected === undefined ? undefined : get(selected.record)
    return derive.selectedDetails(user, get(isSelectionFollowed))
  })
}

export function createDerivedAtoms(board: BoardAtoms, derive: Derive): DerivedAtoms {
  const roster = rosterOf(board.users)
  const visibleIds = visibleIdsOf(roster, board, derive)
  return {
    visibleIds,
    visibleStats: visibleStatsOf(board.users, visibleIds, derive),
    presenceCounts: atom((get) => derive.presenceCounts(get(roster))),
    totalScore: atom((get) => derive.totalScore(get(roster))),
    topIds: topIdsOf(roster, board, derive),
    followedOnline: followedOnlineOf(board, derive),
    selectedDetails: selectedDetailsOf(board, derive),
  }
}

export function createMetricFieldAtoms(derived: DerivedAtoms): MetricFieldAtoms {
  const { presenceCounts, visibleStats } = derived
  return {
    presenceCounts: {
      available: atom((get) => get(presenceCounts).available),
      away: atom((get) => get(presenceCounts).away),
      offline: atom((get) => get(presenceCounts).offline),
    },
    visibleCount: atom((get) => get(visibleStats).count),
    visibleAverageScore: atom((get) => get(visibleStats).averageScore),
  }
}
