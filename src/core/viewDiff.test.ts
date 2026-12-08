import { describe, expect, it } from 'vitest'
import { recordFromKeys } from './recordFromKeys.ts'
import { readScenario } from './scenario.ts'
import { createSchedule } from './schedule.ts'
import { shallowEqual } from './shallowEqual.ts'
import { applyEvent } from './state.ts'
import { componentKinds } from './types.ts'
import { createViewDiff } from './viewDiff.ts'
import type { ViewChange } from './viewDiff.ts'
import { computeExpectedViews } from './views.ts'
import type { ExpectedViews } from './views.ts'

const scale = 1
const schedule = createSchedule(readScenario(new URLSearchParams({ users: '60', seconds: '8' })))

function diffEveryView(before: ExpectedViews, after: ExpectedViews): ViewChange[] {
  return componentKinds.flatMap((kind) => {
    const previous: ReadonlyMap<string, unknown> = before[kind]
    const next: ReadonlyMap<string, unknown> = after[kind]
    const shown = [...next].flatMap(([key, view]): ViewChange[] => {
      if (!previous.has(key)) return [{ kind, key, change: 'mount', view }]
      return shallowEqual(previous.get(key), view) ? [] : [{ kind, key, change: 'render', view }]
    })
    const gone = [...previous]
      .filter(([key]) => !next.has(key))
      .map(([key, view]): ViewChange => ({ kind, key, change: 'unmount', view }))
    return [...shown, ...gone]
  })
}

function labelsOf(changes: readonly ViewChange[]) {
  return changes.map(({ kind, key, change }) => `${change} ${kind}[${key}]`).sort()
}

describe('view diff', () => {
  it('starts with a mount of every expected view', () => {
    const nothingShown = recordFromKeys(componentKinds, () => new Map<string, never>())
    const changes = createViewDiff(schedule.initialState, scale).initialChanges
    const everyView = diffEveryView(
      nothingShown,
      computeExpectedViews(schedule.initialState, scale),
    )
    expect(changes.every(({ change }) => change === 'mount')).toBe(true)
    expect(labelsOf(changes)).toEqual(labelsOf(everyView))
  })

  it('lists for every event exactly the changes of a full re-diff, in kind order', () => {
    const diff = createViewDiff(schedule.initialState, scale)
    let state = schedule.initialState
    let views = computeExpectedViews(state, scale)
    const unmountedKinds = new Set<string>()
    for (const { event } of schedule.events) {
      const next = applyEvent(state, event)
      const nextViews = computeExpectedViews(next, scale)
      const changes = diff.apply(next, event)
      expect(labelsOf(changes)).toEqual(labelsOf(diffEveryView(views, nextViews)))
      const kindOrder = changes.map(({ kind }) => componentKinds.indexOf(kind))
      expect(kindOrder).toEqual(kindOrder.toSorted((left, right) => left - right))
      for (const { kind, change } of changes) if (change === 'unmount') unmountedKinds.add(kind)
      state = next
      views = nextViews
    }
    expect(unmountedKinds).toEqual(new Set(['card', 'leaderboardRow']))
  })
})
