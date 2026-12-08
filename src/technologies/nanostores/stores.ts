import { atom, computed, map } from 'nanostores'
import type { MapStore, ReadableAtom, WritableAtom } from 'nanostores'
import { featureBucket } from '../../kit/tech.ts'
import type { Feature, FeatureStatus, Filter, SortKey, State, User } from '../../kit/tech.ts'

export type UserStores = {
  readonly record: MapStore<User>
  readonly isFollowed: ReadableAtom<boolean>
  readonly isSelected: ReadableAtom<boolean>
}

export type BoardStores = {
  readonly users: readonly UserStores[]
  readonly followedIds: WritableAtom<readonly number[]>
  readonly selectedId: WritableAtom<number>
  readonly filter: WritableAtom<Filter>
  readonly sort: WritableAtom<SortKey>
  readonly isLeaderboardOpen: WritableAtom<boolean>
  readonly clockSeconds: WritableAtom<number>
  readonly unread: WritableAtom<number>
}

export type FeatureStores = {
  readonly counter: WritableAtom<number>
  readonly bucket: ReadableAtom<number>
  readonly status: WritableAtom<FeatureStatus>
  readonly data: WritableAtom<number>
}

type Relations = Pick<BoardStores, 'followedIds' | 'selectedId'>

export function storesAt<Stores>(list: readonly Stores[], id: number): Stores {
  const stores = list[id]
  if (stores === undefined) throw new RangeError(`no stores hold id ${id}`)
  return stores
}

function userStores(initial: User, { followedIds, selectedId }: Relations): UserStores {
  return {
    record: map(initial),
    isFollowed: computed(followedIds, (ids) => ids.includes(initial.id)),
    isSelected: computed(selectedId, (id) => id === initial.id),
  }
}

export function createBoardStores(state: State): BoardStores {
  const relations: Relations = {
    followedIds: atom<readonly number[]>(state.followedIds),
    selectedId: atom(state.selectedId),
  }
  return {
    ...relations,
    users: state.users.map((user) => userStores(user, relations)),
    filter: atom(state.filter),
    sort: atom(state.sort),
    isLeaderboardOpen: atom(state.isLeaderboardOpen),
    clockSeconds: atom(state.clockSeconds),
    unread: atom(state.unread),
  }
}

export function createFeatureStores(initial: Feature): FeatureStores {
  const counter = atom(initial.counter)
  return {
    counter,
    bucket: computed(counter, (count) => featureBucket(count)),
    status: atom(initial.status),
    data: atom(initial.data),
  }
}
