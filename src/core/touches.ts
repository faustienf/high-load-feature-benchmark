import { computeVisibleIds } from './derive.ts'
import { itemAt } from './itemAt.ts'
import { sameItems, shallowEqualLists } from './shallowEqual.ts'
import { derivedNames } from './types.ts'
import type { DerivedName, State, User } from './types.ts'

export type DerivedInputs = Readonly<Record<DerivedName, readonly unknown[]>>

export function pickUsers(users: readonly User[], ids: readonly number[]): User[] {
  return ids.map((id) => itemAt(users, id))
}

function memoizeByReferences<Result>(
  readKey: (state: State) => readonly unknown[],
  compute: (state: State) => Result,
): (state: State) => Result {
  let last: { key: readonly unknown[]; result: Result } | null = null
  return (state) => {
    const key = readKey(state)
    if (last === null || !sameItems(last.key, key)) last = { key, result: compute(state) }
    return last.result
  }
}

function readVisibleIdsInputs({ users, filter, sort, followedIds }: State) {
  return [users, filter, sort, filter.isFollowedOnly ? followedIds : null]
}

function readTopIdsInputs({ isLeaderboardOpen, users }: State) {
  return isLeaderboardOpen ? [true, users] : [false]
}

function readSelectedDetailsInputs({ users, selectedId, followedIds }: State) {
  return [users[selectedId], followedIds.includes(selectedId)]
}

export function createDerivedInputsReader(): (state: State) => DerivedInputs {
  const readVisibleUsers = memoizeByReferences(readVisibleIdsInputs, (state) =>
    pickUsers(
      state.users,
      computeVisibleIds(state.users, () => state.followedIds, state),
    ),
  )
  const readFollowedUsers = memoizeByReferences(
    ({ users, followedIds }) => [users, followedIds],
    ({ users, followedIds }) => pickUsers(users, followedIds),
  )

  return (state) => {
    const usersOnly = [state.users]
    return {
      visibleIds: readVisibleIdsInputs(state),
      visibleStats: [readVisibleUsers(state)],
      topIds: readTopIdsInputs(state),
      followedOnline: [readFollowedUsers(state)],
      selectedDetails: readSelectedDetailsInputs(state),
      presenceCounts: usersOnly,
      totalScore: usersOnly,
    }
  }
}

export function listTouchedDerived(before: DerivedInputs, after: DerivedInputs): DerivedName[] {
  return derivedNames.filter((name) => !shallowEqualLists(before[name], after[name]))
}
