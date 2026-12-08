import { atom } from 'jotai'
import type { Atom, PrimitiveAtom } from 'jotai'
import { featureBucket } from '../../kit/tech.ts'
import type {
  Feature,
  FeatureStatus,
  Filter,
  Presence,
  SortKey,
  State,
  User,
} from '../../kit/tech.ts'

export type UserAtoms = {
  readonly record: PrimitiveAtom<User>
  readonly name: Atom<string>
  readonly score: Atom<number>
  readonly presence: Atom<Presence>
  readonly isFollowed: Atom<boolean>
  readonly isSelected: Atom<boolean>
}

export type BoardAtoms = {
  readonly users: readonly UserAtoms[]
  readonly followedIds: PrimitiveAtom<readonly number[]>
  readonly selectedId: PrimitiveAtom<number>
  readonly filter: PrimitiveAtom<Filter>
  readonly sort: PrimitiveAtom<SortKey>
  readonly isLeaderboardOpen: PrimitiveAtom<boolean>
  readonly clockSeconds: PrimitiveAtom<number>
  readonly unread: PrimitiveAtom<number>
}

export type FeatureAtoms = {
  readonly counter: PrimitiveAtom<number>
  readonly bucket: Atom<number>
  readonly status: PrimitiveAtom<FeatureStatus>
  readonly data: PrimitiveAtom<number>
}

type Relations = Pick<BoardAtoms, 'followedIds' | 'selectedId'>

export function atomsAt<Atoms>(list: readonly Atoms[], id: number): Atoms {
  const atoms = list[id]
  if (atoms === undefined) throw new RangeError(`no atoms hold id ${id}`)
  return atoms
}

function userAtoms(initial: User, { followedIds, selectedId }: Relations): UserAtoms {
  const record = atom(initial)
  return {
    record,
    name: atom((get) => get(record).name),
    score: atom((get) => get(record).score),
    presence: atom((get) => get(record).presence),
    isFollowed: atom((get) => get(followedIds).includes(initial.id)),
    isSelected: atom((get) => get(selectedId) === initial.id),
  }
}

export function createBoardAtoms(state: State): BoardAtoms {
  const relations: Relations = {
    followedIds: atom<readonly number[]>(state.followedIds),
    selectedId: atom(state.selectedId),
  }
  return {
    ...relations,
    users: state.users.map((user) => userAtoms(user, relations)),
    filter: atom(state.filter),
    sort: atom(state.sort),
    isLeaderboardOpen: atom(state.isLeaderboardOpen),
    clockSeconds: atom(state.clockSeconds),
    unread: atom(state.unread),
  }
}

export function createFeatureAtoms(initial: Feature): FeatureAtoms {
  const counter = atom(initial.counter)
  return {
    counter,
    bucket: atom((get) => featureBucket(get(counter))),
    status: atom(initial.status),
    data: atom(initial.data),
  }
}
