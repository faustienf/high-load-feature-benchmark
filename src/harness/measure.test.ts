import { describe, expect, it } from 'vitest'
import { createMeasure } from './measure.ts'
import { exactReadWindowMs, precisionRetryMs } from './mount.ts'
import { createVirtualHost, virtualOriginMs } from './testing/virtualHost.ts'

const throttledReadMs = 50

const cardView = { id: 3, name: 'u3', score: 10, presence: 'available', isFollowed: false }

function setUp(hasHeap = false) {
  const host = createVirtualHost({ hiddenAtMs: null, hasHeap })
  return { host, measure: createMeasure({ host, isHighlighting: false }) }
}

describe('measure counts', () => {
  it('counts mounts, renders and wasted renders per kind and in total', () => {
    const { measure } = setUp()
    measure.recordCommit('card', '3', cardView, { isMount: true, isWasted: false })
    measure.recordCommit('card', '3', cardView, { isMount: false, isWasted: true })
    measure.recordCommit('badge', 'single', { unread: 1 }, { isMount: false, isWasted: false })
    expect(measure.readRenderTotals().card).toEqual({ mounts: 1, renders: 1, wastedRenders: 1 })
    expect(measure.readRenderTotals().badge).toEqual({ mounts: 0, renders: 1, wastedRenders: 0 })
    expect(measure.readCounts()).toMatchObject({ mounts: 1, renders: 2, wastedRenders: 1 })
  })

  it('counts events with their reference recomputes and the actual recomputes', () => {
    const { host, measure } = setUp()
    measure.countEvent(['visibleIds', 'topIds'])
    measure.countEvent(['topIds'])
    const result = measure.deriveRunner('topIds', () => {
      host.advance(0.25)
      return 'ranked'
    })
    expect(result).toBe('ranked')
    expect(measure.derive.totalScore([{ id: 0, name: 'a', presence: 'away', score: 4 }])).toBe(4)
    expect(measure.readRecomputes().topIds).toEqual({ actual: 1, reference: 2 })
    expect(measure.readRecomputes().totalScore).toEqual({ actual: 1, reference: 0 })
    expect(measure.readCounts()).toMatchObject({ events: 2, recomputes: 2 })
    expect(measure.readDeriveMs()).toBe(0.25)
  })

  it('counts side-effect runs per id', () => {
    const { measure } = setUp()
    measure.runSideEffect({ id: 4, kind: 'after', featureId: 28 })
    measure.runSideEffect({ id: 4, kind: 'after', featureId: 28 })
    expect(measure.readSideEffectRuns(4)).toBe(2)
    expect(measure.readSideEffectRuns(5)).toBe(0)
    expect(measure.readCounts().sideEffects).toBe(2)
  })

  it('resets every counter but keeps the rendered views', () => {
    const { host, measure } = setUp()
    measure.recordCommit('card', '3', cardView, { isMount: true, isWasted: false })
    measure.countEvent(['visibleIds'])
    measure.runSideEffect({ id: 1, kind: 'before', featureId: 7 })
    measure.deriveRunner('visibleIds', () => host.advance(1))
    measure.resetCounts()
    const counts = measure.readCounts()
    expect(Object.keys(counts)).toHaveLength(6)
    expect(new Set(Object.values(counts))).toEqual(new Set([0]))
    expect(measure.readRenderTotals().card.mounts).toBe(0)
    expect(measure.readRecomputes().visibleIds).toEqual({ actual: 0, reference: 0 })
    expect(measure.readSideEffectRuns(1)).toBe(0)
    expect(measure.readDeriveMs()).toBe(0)
    expect(measure.readRendered('card')).toEqual([{ key: '3', view: cardView, instances: 1 }])
  })

  it('hands out copies of its totals', () => {
    const { measure } = setUp()
    measure.readRenderTotals().card.mounts = 9
    measure.readRecomputes().topIds.actual = 9
    measure.readCounts().events = 9
    expect(measure.readRenderTotals().card.mounts).toBe(0)
    expect(measure.readRecomputes().topIds.actual).toBe(0)
    expect(measure.readCounts().events).toBe(0)
  })
})

describe('rendered view registry', () => {
  it('keeps a copy of the last committed view', () => {
    const { measure } = setUp()
    const ids = [1, 2]
    measure.recordCommit('grid', 'single', ids, { isMount: true, isWasted: false })
    ids.push(3)
    expect(measure.readRendered('grid')).toEqual([{ key: 'single', view: [1, 2], instances: 1 }])
  })

  it('tracks instances across double mounts and forgets one instance at a time', () => {
    const { measure } = setUp()
    measure.recordCommit('card', '3', cardView, { isMount: true, isWasted: false })
    measure.recordCommit('card', '3', cardView, { isMount: true, isWasted: false })
    expect(measure.readRendered('card')[0]?.instances).toBe(2)
    measure.forgetView('card', '3')
    expect(measure.readRendered('card')[0]?.instances).toBe(1)
    measure.forgetView('card', '3')
    expect(measure.readRendered('card')).toEqual([])
    measure.forgetView('card', '3')
    expect(measure.readRendered('card')).toEqual([])
  })

  it('calls the commit listener with the committed view until it is removed', () => {
    const { measure } = setUp()
    const seen: unknown[] = []
    measure.onCommit((kind, view) => seen.push([kind, view]))
    measure.recordCommit('badge', 'single', { unread: 2 }, { isMount: false, isWasted: false })
    measure.onCommit(null)
    measure.recordCommit('badge', 'single', { unread: 3 }, { isMount: false, isWasted: false })
    expect(seen).toEqual([['badge', { unread: 2 }]])
  })
})

describe('deferred work', () => {
  it('credits the owner read at capture time once the microtask after the callback runs', () => {
    const { host, measure } = setUp()
    measure.setOwner('app')
    const deferred = measure.deferred.capture(() => host.advance(0.5))
    measure.setOwner('board')
    const readings: number[] = []
    host.setTimer(() => {
      deferred()
      readings.push(measure.readDeferredMs().total)
      host.queueMicrotask(() => host.advance(0.25))
    }, 0)
    host.runUntil(() => measure.readDeferredMs().total > 0, virtualOriginMs + 10)
    expect(readings).toEqual([0])
    expect(measure.readDeferredMs()).toEqual({
      total: 0.5,
      byOwner: { board: 0, app: 0.5, filterSort: 0 },
    })
  })

  it('adds work without an owner to the total only', () => {
    const { host, measure } = setUp()
    const deferred = measure.deferred.capture(() => host.advance(1))
    host.setTimer(deferred, 0)
    host.runUntil(() => measure.readDeferredMs().total > 0, virtualOriginMs + 10)
    expect(measure.readDeferredMs()).toEqual({
      total: 1,
      byOwner: { board: 0, app: 0, filterSort: 0 },
    })
  })
})

describe('commit attribution', () => {
  const view = { unread: 1 }
  const render = { isMount: false, isWasted: false }

  it('ignores commits before the run starts', () => {
    const { measure } = setUp()
    measure.recordCommit('badge', 'single', view, render)
    measure.startAttribution()
    expect(measure.readUnattributedCommits()).toBe(0)
  })

  it('attributes commits inside an open probe window and counts the rest', () => {
    const { measure } = setUp()
    measure.startAttribution()
    measure.openProbeWindow()
    measure.recordCommit('badge', 'single', view, render)
    measure.closeProbeWindow()
    measure.recordCommit('badge', 'single', view, render)
    expect(measure.readUnattributedCommits()).toBe(1)
  })

  it('attributes commits of a captured callback until its closing microtask', () => {
    const { host, measure } = setUp()
    measure.startAttribution()
    const deferred = measure.deferred.capture(() => {
      measure.recordCommit('badge', 'single', view, render)
      host.queueMicrotask(() => measure.recordCommit('badge', 'single', view, render))
    })
    host.setTimer(deferred, 0)
    host.setTimer(() => measure.recordCommit('badge', 'single', view, render), 1)
    host.runUntil(() => measure.readCounts().renders === 3, virtualOriginMs + 10)
    expect(measure.readUnattributedCommits()).toBe(1)
  })

  it('starts counting again from zero after a reset', () => {
    const { measure } = setUp()
    measure.startAttribution()
    measure.recordCommit('badge', 'single', view, render)
    measure.resetCounts()
    expect(measure.readUnattributedCommits()).toBe(0)
  })
})

describe('mount window', () => {
  it('measures the time to the mount probe rounded to a tenth, once per document', () => {
    const { host, measure } = setUp()
    measure.markMountStart()
    host.advance(12.34375)
    expect(measure.takeMount()).toEqual({ timeMs: 12.3, heapMb: null })
    measure.markMountStart()
    host.advance(5)
    expect(measure.takeMount()).toBeNull()
  })

  it('reports no mount when the window never opened', () => {
    expect(setUp().measure.takeMount()).toBeNull()
  })

  it('reports the retained heap in MiB after garbage collection', () => {
    const { host, measure } = setUp(true)
    measure.markMountStart()
    host.advance(512)
    expect(measure.takeMount()).toEqual({ timeMs: 512, heapMb: 0.5 })
    expect(measure.isGcExposed).toBe(true)
  })

  it('reports no heap when both readings are equal', () => {
    const { host, measure } = setUp(true)
    measure.markMountStart()
    host.advance(0.5)
    expect(measure.takeMount()).toEqual({ timeMs: 0.5, heapMb: null })
  })

  it('flags precise memory when three readings a millisecond apart all move', () => {
    const { host, measure } = setUp(true)
    measure.startMemoryPrecisionProbe()
    expect(measure.takeIsPreciseMemoryInfo()).toBe(false)
    measure.startMemoryPrecisionProbe()
    host.runUntil(() => false, host.now() + 10)
    expect(measure.takeIsPreciseMemoryInfo()).toBe(true)
    expect(measure.takeIsPreciseMemoryInfo()).toBe(false)
  })

  it('does not flag a heap that refreshes at most every 50 ms, as Chrome does without the flag', () => {
    const host = createVirtualHost({ hiddenAtMs: null, hasHeap: true })
    const readFresh = host.readHeapBytes
    if (readFresh === null) throw new Error('the virtual host has no heap')
    let refreshedAt = Number.NEGATIVE_INFINITY
    let cached = 0
    const readThrottled = () => {
      if (host.now() - refreshedAt >= throttledReadMs) {
        refreshedAt = host.now()
        cached = readFresh()
      }
      return cached
    }
    const measure = createMeasure({
      host: { ...host, readHeapBytes: readThrottled },
      isHighlighting: false,
    })
    for (const startAfterMs of [0, 20, 49]) {
      host.advance(startAfterMs)
      measure.startMemoryPrecisionProbe()
      host.runUntil(() => false, host.now() + 10)
      expect(measure.takeIsPreciseMemoryInfo()).toBe(false)
    }
  })

  it('reads again later when a busy thread spreads the readings over the window', () => {
    const host = createVirtualHost({ hiddenAtMs: null, hasHeap: true })
    let delayedTimers = 2
    const busyHost = {
      ...host,
      setTimer(callback: () => void, delayMs: number) {
        const extraMs = delayedTimers > 0 ? exactReadWindowMs : 0
        delayedTimers -= 1
        return host.setTimer(callback, delayMs + extraMs)
      },
    }
    const measure = createMeasure({ host: busyHost, isHighlighting: false })
    measure.startMemoryPrecisionProbe()
    host.runUntil(() => false, host.now() + exactReadWindowMs * 2 + 2)
    expect(delayedTimers).toBeLessThan(0)
    host.runUntil(() => false, host.now() + precisionRetryMs + 10)
    expect(measure.takeIsPreciseMemoryInfo()).toBe(true)
  })

  it('never flags precise memory without a heap reading', () => {
    const { host, measure } = setUp()
    measure.startMemoryPrecisionProbe()
    host.runUntil(() => false, host.now() + 10)
    expect(measure.takeIsPreciseMemoryInfo()).toBe(false)
    expect(measure.isGcExposed).toBe(false)
  })
})

describe('highlighting flag', () => {
  it('starts from the option and follows later changes', () => {
    const host = createVirtualHost({ hiddenAtMs: null, hasHeap: false })
    const measure = createMeasure({ host, isHighlighting: true })
    expect(measure.isHighlighting).toBe(true)
    measure.setHighlighting(false)
    expect(measure.isHighlighting).toBe(false)
  })
})
