// @vitest-environment happy-dom
import { isValidElement, useSyncExternalStore } from 'react'
import { describe, expect, it } from 'vitest'
import { countDerive } from '../core/derive.ts'
import type { BenchEvent, State } from '../core/types.ts'
import { createSeededState } from '../core/testing/seededState.ts'
import { shallowEqual as harnessShallowEqual } from '../core/shallowEqual.ts'
import { createHandlesContext, defineBindings, shallowEqual } from './tech.ts'
import type { StoreInput, TechnologyHooks } from './tech.ts'
import { renderInDocument } from './testing/renderInDocument.ts'

type CounterHandles = { read(): number; subscribe(listener: () => void): () => void }

const { Provider, useHandles } = createHandlesContext<CounterHandles>('CounterHandles')

function useUnreadFromHandles() {
  const handles = useHandles()
  return useSyncExternalStore(handles.subscribe, handles.read)
}

function failingHook(): never {
  throw new Error('not used in this test')
}

const unusedHooks: TechnologyHooks = {
  usePresenceCounts: failingHook,
  useTotalScore: failingHook,
  useFollowedOnline: failingHook,
  useVisibleStats: failingHook,
  useUnread: useUnreadFromHandles,
  useClock: failingHook,
  useFilterBar: failingHook,
  useVisibleIds: failingHook,
  useCard: failingHook,
  useTopIds: failingHook,
  useLeaderboardRow: failingHook,
  useSelected: failingHook,
  useFeatureBucket: failingHook,
  useFeatureStatus: failingHook,
  useFeatureData: failingHook,
}

function storeInputOf(state: State): StoreInput {
  return {
    state,
    sideEffects: [],
    derive: countDerive(() => {}),
    runSideEffect() {},
    deferred: { capture: (callback) => callback },
  }
}

function UnreadText() {
  return <span>{useUnreadFromHandles()}</span>
}

describe('defineBindings', () => {
  it('opens a store, forwards dispatch and dispose, and provides the handles', () => {
    const received: BenchEvent[] = []
    const inputs: StoreInput[] = []
    let disposed = 0
    const bindings = defineBindings<CounterHandles>({
      ...unusedHooks,
      Provider,
      createStore(input) {
        inputs.push(input)
        let unread = input.state.unread
        const listeners = new Set<() => void>()
        return {
          dispatch(event) {
            received.push(event)
            if (event.type === 'unread') unread += event.delta
            for (const listener of listeners) listener()
          },
          handles: {
            read: () => unread,
            subscribe(listener) {
              listeners.add(listener)
              return () => listeners.delete(listener)
            },
          },
          dispose: () => {
            disposed += 1
          },
        }
      },
    })
    expect(Object.keys(bindings.hooks)).toHaveLength(15)
    expect(bindings.hooks.useUnread).toBe(useUnreadFromHandles)
    const input = storeInputOf(createSeededState(4))
    const opened = bindings.open(input)
    expect(inputs).toEqual([input])
    const board = <UnreadText />
    expect(opened.provide(board)).toMatchObject({ type: Provider, props: { children: board } })
    const tree = renderInDocument(opened.provide(board))
    expect(tree.container.textContent).toBe('0')
    opened.dispatch({ type: 'unread', delta: 2 })
    expect(received).toEqual([{ type: 'unread', delta: 2 }])
    tree.unmount()
    opened.dispose()
    expect(disposed).toBe(1)
  })

  it('wraps the board in a pass-through component when a technology has no Provider', () => {
    const bindings = defineBindings<null>({
      ...unusedHooks,
      createStore: () => ({ dispatch() {}, handles: null }),
    })
    const opened = bindings.open(storeInputOf(createSeededState(4)))
    const board = <b>plain</b>
    const provided = opened.provide(board)
    if (!isValidElement<{ children: unknown }>(provided)) throw new Error('expected an element')
    expect(typeof provided.type).toBe('function')
    expect(provided.props.children).toBe(board)
    const tree = renderInDocument(provided)
    expect(tree.container.innerHTML).toBe('<b>plain</b>')
    tree.unmount()
    expect(() => opened.dispose()).not.toThrow()
  })

  it('names the handles when they are read outside their provider', () => {
    expect(() => renderInDocument(<UnreadText />)).toThrow(
      /CounterHandles is read outside its provider/,
    )
  })
})

describe('the shared comparator', () => {
  type Comparator<Value> = (left: Value, right: Value) => boolean

  function keepStable<Value>(isEqual: Comparator<Value>, last: Value, next: Value): Value {
    return isEqual(last, next) ? last : next
  }

  it('is the shallow equality the harness counts wasted renders and inputs with', () => {
    expect(shallowEqual).toBe(harnessShallowEqual)
  })

  it('fits a comparator slot of any value type and keeps an equal list or object', () => {
    const ids: readonly number[] = [3, 1, 2]
    expect(keepStable<readonly number[]>(shallowEqual, ids, [3, 1, 2])).toBe(ids)
    const stats = { count: 2, averageScore: 10 }
    expect(keepStable(shallowEqual, stats, { averageScore: 10, count: 2 })).toBe(stats)
    const changed = [3, 2, 1]
    expect(keepStable<readonly number[]>(shallowEqual, ids, changed)).toBe(changed)
  })

  it('compares arrays item by item and objects key by key with Object.is, one level deep', () => {
    const shared = { id: 1 }
    expect(shallowEqual([shared, Number.NaN], [shared, Number.NaN])).toBe(true)
    expect(shallowEqual([{ id: 1 }], [{ id: 1 }])).toBe(false)
    expect(shallowEqual([1, 2], [1, 2, 3])).toBe(false)
    expect(shallowEqual({ user: shared }, { user: shared })).toBe(true)
    expect(shallowEqual({ a: 1 }, { a: 1, b: undefined })).toBe(false)
    expect(shallowEqual([0], [-0])).toBe(false)
    expect(shallowEqual(['a'], { 0: 'a' })).toBe(false)
    expect(shallowEqual(null, {})).toBe(false)
  })
})
