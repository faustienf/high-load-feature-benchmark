import { describe, expect, it } from 'vitest'
import { applyEvent } from './state.ts'
import { createSeededState } from './testing/seededState.ts'
import { componentKinds } from './types.ts'
import type { ComponentKind, State } from './types.ts'
import { computeExpectedViews, listViewMismatches } from './views.ts'
import type { ExpectedViews, RenderedView } from './views.ts'

function createState(): State {
  return createSeededState(12)
}

function renderExactly(expected: ExpectedViews) {
  const rendered = new Map<ComponentKind, RenderedView[]>(
    componentKinds.map((kind) => [
      kind,
      [...expected[kind]].map(([key, view]) => ({
        key,
        view: structuredClone(view),
        instances: 1,
      })),
    ]),
  )
  return (kind: ComponentKind) => rendered.get(kind) ?? []
}

describe('computeExpectedViews', () => {
  it('expects one card per visible user and one row per leaderboard place', () => {
    const views = computeExpectedViews(createState(), 1)
    const visibleIds = views.grid.get('single') ?? []
    const topIds = views.leaderboard.get('single') ?? []
    expect([...views.card.keys()]).toEqual(visibleIds.map(String))
    expect([...views.leaderboardRow.values()].map(({ id, rank }) => [id, rank])).toEqual(
      topIds.map((id, index) => [id, index + 1]),
    )
    expect(views.appComponent.size).toBe(1300)
  })

  it('marks the selected and followed cards', () => {
    const state = applyEvent(createState(), { type: 'select', id: 4 })
    const card = computeExpectedViews(state, 1).card.get('4')
    expect(card).toMatchObject({ id: 4, isSelected: true })
    expect(card?.isFollowed).toBe(state.followedIds.includes(4))
  })

  it('expects no rows while the leaderboard is closed', () => {
    const state = applyEvent(createState(), { type: 'leaderboard', isOpen: false })
    const views = computeExpectedViews(state, 2)
    expect(views.leaderboard.get('single')).toEqual([])
    expect(views.leaderboardRow.size).toBe(0)
    expect(views.appComponent.size).toBe(2600)
  })
})

describe('listViewMismatches', () => {
  const expected = computeExpectedViews(createState(), 1)
  const exact = renderExactly(expected)

  it('accepts views that are shallow-equal to the expected ones', () => {
    expect(listViewMismatches(expected, exact)).toEqual([])
  })

  it('reports missing, extra, duplicated and different views', () => {
    const readRendered = (kind: ComponentKind): readonly RenderedView[] => {
      if (kind === 'badge') return [{ key: 'single', view: { unread: 3 }, instances: 1 }]
      if (kind === 'clock') return []
      if (kind === 'selected') return [{ key: 'single', view: null, instances: 1 }]
      const views = exact(kind)
      if (kind !== 'card') return views
      return [
        ...views.slice(1).map((view, index) => (index === 0 ? { ...view, instances: 2 } : view)),
        { key: '999', view: null, instances: 1 },
      ]
    }
    const [firstCard, secondCard] = expected.card.keys()
    expect(listViewMismatches(expected, readRendered)).toEqual([
      `card[${secondCard}] is mounted 2 times at once`,
      `card[${firstCard}] is missing`,
      'card[999] is not expected',
      `selected[single] shows null instead of ${JSON.stringify(expected.selected.get('single'))}`,
      'badge[single] shows {"unread":3} instead of {"unread":0}',
      'clock[single] is missing',
    ])
  })
})
