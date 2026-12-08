import { describe, expect, it } from 'vitest'
import { applyEvent, replayEvents } from './state.ts'
import { createSeededState } from './testing/seededState.ts'
import type { BenchEvent, State } from './types.ts'

function createSmallState(): State {
  return createSeededState(30)
}

describe('createInitialState', () => {
  it('starts with all users shown by score, the first one selected and the leaderboard open', () => {
    const state = createSmallState()
    expect(state.filter).toEqual({ isFollowedOnly: false, minScore: 0, presence: 'all' })
    expect(state).toMatchObject({ sort: 'score', selectedId: 0, isLeaderboardOpen: true })
    expect([state.clockSeconds, state.unread]).toEqual([0, 0])
    expect(state.users.map(({ id }) => id)).toEqual(Array.from({ length: 30 }, (_, id) => id))
    expect(state.features).toHaveLength(150)
    expect(state.followedIds).toEqual(state.followedIds.toSorted((left, right) => left - right))
    expect(new Set(state.followedIds).size).toBe(24)
  })

  it('follows every user when there are fewer users than follows', () => {
    const state = createSeededState(10)
    expect(state.followedIds).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
  })
})

describe('applyEvent', () => {
  it('adds relative changes', () => {
    const state = createSmallState()
    const user = state.users[3]
    const feature = state.features[8]
    const next = [
      { type: 'score', id: 3, delta: -2 },
      { type: 'unread', delta: 1 },
      { type: 'featureCounter', id: 8, delta: 3 },
      { type: 'unread', delta: 1 },
    ] satisfies BenchEvent[]
    const result = replayEvents(
      state,
      next.map((event) => ({ event })),
    )
    expect(result.users[3]?.score).toBe((user?.score ?? 0) - 2)
    expect(result.unread).toBe(2)
    expect(result.features[8]?.counter).toBe((feature?.counter ?? 0) + 3)
  })

  it('keeps every untouched slice by reference', () => {
    const state = createSmallState()
    const afterAppEvent = applyEvent(state, { type: 'requestStart', id: 4 })
    const afterBoardEvent = applyEvent(state, {
      type: 'presence',
      id: 2,
      presence: 'away',
      score: 9,
    })
    expect(afterAppEvent.users).toBe(state.users)
    expect(afterAppEvent.features[3]).toBe(state.features[3])
    expect(afterAppEvent.features[4]).toMatchObject({ status: 'loading' })
    expect(afterBoardEvent.features).toBe(state.features)
    expect(afterBoardEvent.users[1]).toBe(state.users[1])
    expect(afterBoardEvent.users[2]).toMatchObject({ presence: 'away', score: 9 })
  })

  it('never changes the previous state', () => {
    const state = createSmallState()
    const snapshot = structuredClone(state)
    applyEvent(state, { type: 'score', id: 1, delta: 5 })
    applyEvent(state, { type: 'follow', id: 29, isFollowed: true })
    applyEvent(state, { type: 'requestDone', id: 0, data: 4 })
    expect(state).toEqual(snapshot)
  })

  it('keeps followed ids sorted', () => {
    const state = { ...createSmallState(), followedIds: [2, 9, 14] }
    expect(applyEvent(state, { type: 'follow', id: 5, isFollowed: true }).followedIds).toEqual([
      2, 5, 9, 14,
    ])
    expect(applyEvent(state, { type: 'follow', id: 9, isFollowed: false }).followedIds).toEqual([
      2, 14,
    ])
  })

  it('completes a request with its data', () => {
    const state = applyEvent(createSmallState(), { type: 'requestDone', id: 6, data: 3 })
    expect(state.features[6]).toMatchObject({ status: 'ready', data: 3 })
  })

  it('sets the board controls', () => {
    const filter = { presence: 'away', minScore: 10, isFollowedOnly: true } as const
    const events = [
      { type: 'filter', filter },
      { type: 'sort', sort: 'name' },
      { type: 'select', id: 7 },
      { type: 'leaderboard', isOpen: false },
      { type: 'clock', seconds: 12 },
    ] satisfies BenchEvent[]
    const state = replayEvents(
      createSmallState(),
      events.map((event) => ({ event })),
    )
    expect(state).toMatchObject({
      filter,
      sort: 'name',
      selectedId: 7,
      isLeaderboardOpen: false,
      clockSeconds: 12,
    })
  })

  it('rejects an unknown user', () => {
    expect(() => applyEvent(createSmallState(), { type: 'score', id: 30, delta: 1 })).toThrow(
      RangeError,
    )
  })
})

describe('replayEvents', () => {
  it('stops after the given number of events', () => {
    const unread = { event: { type: 'unread', delta: 1 } } satisfies { event: BenchEvent }
    expect(replayEvents(createSmallState(), [unread, unread], 1).unread).toBe(1)
  })
})
