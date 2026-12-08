import { describe, expect, it } from 'vitest'
import { applyEvent } from './state.ts'
import { createSeededState } from './testing/seededState.ts'
import { createDerivedInputsReader, listTouchedDerived } from './touches.ts'
import type { BenchEvent, State } from './types.ts'

function createState(): State {
  return createSeededState(40)
}

function touchesOf(state: State, event: BenchEvent) {
  const readInputs = createDerivedInputsReader()
  return listTouchedDerived(readInputs(state), readInputs(applyEvent(state, event)))
}

function findUser(state: State, accept: (state: State, id: number) => boolean) {
  const user = state.users.find(({ id }) => accept(state, id))
  if (user === undefined) throw new Error('no matching user')
  return user
}

function isBystander(state: State, id: number) {
  return id !== state.selectedId && !state.followedIds.includes(id)
}

describe('listTouchedDerived', () => {
  it.each<BenchEvent>([
    { type: 'clock', seconds: 1 },
    { type: 'unread', delta: 1 },
    { type: 'featureCounter', id: 3, delta: 2 },
    { type: 'requestStart', id: 3 },
    { type: 'requestDone', id: 3, data: 1 },
  ])('lets a $type event touch nothing', (event) => {
    expect(touchesOf(createState(), event)).toEqual([])
  })

  it('reads users only while the leaderboard is open', () => {
    const closed = applyEvent(createState(), { type: 'leaderboard', isOpen: false })
    const bystander = findUser(closed, isBystander)
    expect(touchesOf(createState(), { type: 'leaderboard', isOpen: false })).toEqual(['topIds'])
    expect(touchesOf(closed, { type: 'score', id: bystander.id, delta: 3 })).toEqual([
      'visibleIds',
      'visibleStats',
      'presenceCounts',
      'totalScore',
    ])
  })

  it('reads followed ids only while showing followed users', () => {
    const state = createState()
    const stranger = findUser(state, isBystander)
    const follow: BenchEvent = { type: 'follow', id: stranger.id, isFollowed: true }
    const followedOnly = applyEvent(state, {
      type: 'filter',
      filter: { presence: 'all', minScore: 0, isFollowedOnly: true },
    })
    expect(touchesOf(state, follow)).toEqual(['followedOnline'])
    expect(touchesOf(followedOnly, follow)).toEqual([
      'visibleIds',
      'visibleStats',
      'followedOnline',
    ])
  })

  it('touches the selected details when another user is selected', () => {
    expect(touchesOf(createState(), { type: 'select', id: 5 })).toEqual(['selectedDetails'])
  })

  it('ignores a filter equal to the current one', () => {
    const state = createState()
    expect(touchesOf(state, { type: 'filter', filter: { ...state.filter } })).toEqual([])
  })
})

describe('createDerivedInputsReader', () => {
  it('reuses the picked users while their inputs keep their identity', () => {
    const readInputs = createDerivedInputsReader()
    const state = createState()
    const next = applyEvent(state, { type: 'unread', delta: 1 })
    expect(readInputs(next).visibleStats[0]).toBe(readInputs(state).visibleStats[0])
    expect(readInputs(next).followedOnline[0]).toBe(readInputs(state).followedOnline[0])
  })
})
