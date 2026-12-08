import { atom, computed, withChangeHook, withMemo } from '@reatom/core'
import type { Atom, Computed } from '@reatom/core'
import { featureBucket } from '../../kit/tech.ts'
import type {
  CardData,
  Feature,
  FeatureStatus,
  Filter,
  SideEffect,
  SortKey,
  State,
  User,
} from '../../kit/tech.ts'

export type Standing = { name: string; score: number }

export type UserCell = {
  readonly record: Atom<User>
  readonly card: Computed<CardData>
  readonly standing: Computed<Standing>
}

export type BoardCells = {
  readonly users: readonly UserCell[]
  readonly followedIds: Atom<readonly number[]>
  readonly selectedId: Atom<number>
  readonly filter: Atom<Filter>
  readonly sort: Atom<SortKey>
  readonly isLeaderboardOpen: Atom<boolean>
  readonly clockSeconds: Atom<number>
  readonly unread: Atom<number>
}

export type FeatureCell = {
  readonly counter: Atom<number>
  readonly bucket: Computed<number>
  readonly status: Atom<FeatureStatus>
  readonly data: Atom<number>
}

export function cellAt<Cell>(cells: readonly Cell[], id: number): Cell {
  const cell = cells[id]
  if (cell === undefined) throw new RangeError(`no cell holds id ${id}`)
  return cell
}

type Relations = Pick<BoardCells, 'followedIds' | 'selectedId'>

function userCell(initial: User, { followedIds, selectedId }: Relations): UserCell {
  const record = atom(initial)
  const card = computed((): CardData => {
    const { name, score, presence } = record()
    const isFollowed = followedIds().includes(initial.id)
    return { name, score, presence, isFollowed, isSelected: selectedId() === initial.id }
  }).extend(withMemo())
  const standing = computed((): Standing => {
    const { name, score } = record()
    return { name, score }
  }).extend(withMemo())
  return { record, card, standing }
}

export function createBoardCells(state: State): BoardCells {
  const { users, followedIds, selectedId, filter, sort, isLeaderboardOpen, clockSeconds, unread } =
    state
  const relations: Relations = {
    followedIds: atom<readonly number[]>(followedIds),
    selectedId: atom(selectedId),
  }
  return {
    ...relations,
    users: users.map((user) => userCell(user, relations)),
    filter: atom(filter),
    sort: atom(sort),
    isLeaderboardOpen: atom(isLeaderboardOpen),
    clockSeconds: atom(clockSeconds),
    unread: atom(unread),
  }
}

function featureCell(initial: Feature): FeatureCell {
  const counter = atom(initial.counter)
  return {
    counter,
    bucket: computed(() => featureBucket(counter())),
    status: atom(initial.status),
    data: atom(initial.data),
  }
}

function groupByFeature(sideEffects: readonly SideEffect[]) {
  const groups = new Map<number, SideEffect[]>()
  for (const sideEffect of sideEffects) {
    const group = groups.get(sideEffect.featureId)
    if (group === undefined) groups.set(sideEffect.featureId, [sideEffect])
    else group.push(sideEffect)
  }
  return groups
}

export function createFeatureCells(
  features: readonly Feature[],
  sideEffects: readonly SideEffect[],
  runSideEffect: (sideEffect: SideEffect) => void,
): FeatureCell[] {
  const cells = features.map((feature) => featureCell(feature))
  for (const [featureId, group] of groupByFeature(sideEffects)) {
    const runGroup = () => {
      for (const sideEffect of group) runSideEffect(sideEffect)
    }
    cellAt(cells, featureId).data.extend(withChangeHook(runGroup))
  }
  return cells
}
