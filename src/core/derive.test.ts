import { describe, expect, it, vi } from 'vitest'
import {
  computeFollowedOnline,
  computePresenceCounts,
  computeSelectedDetails,
  computeTopIds,
  computeTotalScore,
  computeVisibleIds,
  computeVisibleStats,
  countDerive,
  createDerive,
} from './derive.ts'
import { pickUsers } from './touches.ts'
import type { DerivedName, Filter, User } from './types.ts'

const users: User[] = [
  { id: 0, name: 'Lune', score: 0, presence: 'offline' },
  { id: 1, name: 'Ari', score: 300, presence: 'available' },
  { id: 2, name: 'Ari', score: 120, presence: 'away' },
  { id: 3, name: 'Bo', score: 300, presence: 'available' },
  { id: 4, name: 'Cyr', score: 40, presence: 'available' },
  { id: 5, name: 'Dax', score: 900, presence: 'away' },
  { id: 6, name: 'Eon', score: 10, presence: 'available' },
]

const showAll: Filter = { presence: 'all', minScore: 0, isFollowedOnly: false }

function neverCalled(): never {
  throw new Error('the getter must not be called')
}

describe('computeVisibleIds', () => {
  it('sorts by score descending and breaks ties by id', () => {
    expect(computeVisibleIds(users, neverCalled, { filter: showAll, sort: 'score' })).toEqual([
      5, 1, 3, 2, 4, 6, 0,
    ])
  })

  it('sorts by name and breaks ties by id', () => {
    expect(computeVisibleIds(users, neverCalled, { filter: showAll, sort: 'name' })).toEqual([
      1, 2, 3, 4, 5, 6, 0,
    ])
  })

  it('filters by presence and by an inclusive minimum score', () => {
    const filter: Filter = { presence: 'available', minScore: 40, isFollowedOnly: false }
    expect(computeVisibleIds(users, neverCalled, { filter, sort: 'score' })).toEqual([1, 3, 4])
  })

  it('reads followed ids only for the followed-only filter', () => {
    const getFollowedIds = vi.fn(() => [2, 4, 0])
    const filter: Filter = { ...showAll, isFollowedOnly: true }
    expect(computeVisibleIds(users, getFollowedIds, { filter, sort: 'score' })).toEqual([2, 4, 0])
    expect(getFollowedIds).toHaveBeenCalledOnce()
  })

  it('leaves the input order untouched', () => {
    const copy = users.slice()
    computeVisibleIds(copy, neverCalled, { filter: showAll, sort: 'score' })
    expect(copy).toEqual(users)
  })
})

describe('computeTopIds', () => {
  it('ranks online users by score without reading users while closed', () => {
    expect(computeTopIds(false, neverCalled)).toEqual([])
    expect(computeTopIds(true, () => users)).toEqual([5, 1, 3, 2, 4])
  })
})

describe('the other derived values', () => {
  it('rounds the average score of the visible users', () => {
    expect(computeVisibleStats([])).toEqual({ count: 0, averageScore: 0 })
    expect(computeVisibleStats(users.slice(3, 5))).toEqual({ count: 2, averageScore: 170 })
    expect(computeVisibleStats(users.slice(4, 7))).toEqual({ count: 3, averageScore: 317 })
  })

  it('counts presences and sums scores', () => {
    expect(computePresenceCounts(users)).toEqual({ available: 4, away: 2, offline: 1 })
    expect(computeTotalScore(users)).toBe(1670)
  })

  it('counts followed users that are online', () => {
    expect(computeFollowedOnline(pickUsers(users, [0, 2, 6]))).toBe(2)
  })

  it('describes the selected user or nothing', () => {
    expect(computeSelectedDetails(users[5], true)).toEqual({
      id: 5,
      name: 'Dax',
      score: 900,
      presence: 'away',
      isFollowed: true,
    })
    expect(computeSelectedDetails(undefined, false)).toBeNull()
  })
})

describe('createDerive', () => {
  it('passes every derived value through the runner under its name', () => {
    const names: DerivedName[] = []
    const derive = createDerive((name, compute) => {
      names.push(name)
      return compute()
    })
    derive.visibleIds(users, neverCalled, { filter: showAll, sort: 'name' })
    derive.visibleStats(users)
    derive.presenceCounts(users)
    derive.totalScore(users)
    derive.topIds(false, neverCalled)
    derive.followedOnline(users)
    expect(derive.selectedDetails(users[1], false)).toMatchObject({ id: 1 })
    expect(names).toEqual([
      'visibleIds',
      'visibleStats',
      'presenceCounts',
      'totalScore',
      'topIds',
      'followedOnline',
      'selectedDetails',
    ])
  })

  it('counts recomputes and returns the computed values', () => {
    const counted = vi.fn<(name: DerivedName) => void>()
    const derive = countDerive(counted)
    expect(derive.totalScore(users)).toBe(1670)
    expect(derive.totalScore(users)).toBe(1670)
    expect(counted.mock.calls).toEqual([['totalScore'], ['totalScore']])
  })
})
