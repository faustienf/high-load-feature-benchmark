import { describe, expect, it } from 'vitest'
import { itemAt } from '../../core/itemAt.ts'
import { readScenario } from '../../core/scenario.ts'
import { createSchedule } from '../../core/schedule.ts'
import { expectSideEffectRuns, listSideEffectMismatches } from '../../core/sideEffects.ts'
import { createMeasure } from '../measure.ts'
import type { Measure } from '../measure.ts'
import { createViewValidator } from '../validateViews.ts'
import { createFakeTechnology, dispatchCostClassOf } from './fakeTechnology.ts'
import type { FakeProfile, FakeSink } from './fakeTechnology.ts'
import { baseProfile } from './runnerCases.ts'
import { createVirtualHost, virtualOriginMs } from './virtualHost.ts'
import type { VirtualHost } from './virtualHost.ts'

const scenario = readScenario(new URLSearchParams({ users: '60', seconds: '8' }))
const schedule = createSchedule(scenario)

function drainMicrotasks(host: VirtualHost) {
  host.runUntil(() => true, Number.POSITIVE_INFINITY)
}

function setUp(profile: FakeProfile, sink?: (measure: Measure) => FakeSink) {
  const host = createVirtualHost({ hiddenAtMs: null, hasHeap: false })
  const measure = createMeasure({ host, isHighlighting: false })
  const fake = createFakeTechnology({
    clock: host,
    sink: sink?.(measure) ?? measure,
    initialState: schedule.initialState,
    sideEffects: schedule.sideEffects,
    scale: scenario.scale,
    profile,
  })
  return { host, measure, fake }
}

describe('fake technology', () => {
  it('classifies dispatch costs like the runner does', () => {
    expect(dispatchCostClassOf('sort')).toBe('filterSort')
    expect(dispatchCostClassOf('requestDone')).toBe('app')
    expect(dispatchCostClassOf('presence')).toBe('board')
  })

  it('leaves exactly the expected views rendered at every checkpoint and at the end', () => {
    const { host, measure, fake } = setUp(baseProfile)
    const validate = createViewValidator(measure, scenario.scale)
    fake.mount()
    let nextCheckpoint = 0
    schedule.events.forEach(({ event }, index) => {
      const checkpoint = schedule.checkpoints[nextCheckpoint]
      if (checkpoint?.eventIndex === index) {
        const point = { kind: 'checkpoint', index: nextCheckpoint, atMs: checkpoint.atMs } as const
        expect(validate(checkpoint.state, point)).toEqual([])
        nextCheckpoint += 1
      }
      fake.dispatch(event)
      drainMicrotasks(host)
    })
    expect(nextCheckpoint).toBe(schedule.checkpoints.length)
    expect(validate(schedule.finalState, { kind: 'final' })).toEqual([])
    expect(measure.readCounts().wastedRenders).toBe(0)
  })

  it('commits through captured deferred callbacks in the deferred profile', () => {
    let openCaptures = 0
    let commitsOutside = 0
    let commitsInside = 0
    const { host, fake } = setUp({ ...baseProfile, commits: 'deferred' }, (measure) => ({
      ...measure,
      deferred: {
        capture: (callback) => () => {
          openCaptures += 1
          callback()
          openCaptures -= 1
        },
      },
      recordCommit(...commit) {
        if (openCaptures === 0) commitsOutside += 1
        else commitsInside += 1
        measure.recordCommit(...commit)
      },
    }))
    fake.mount()
    const mountCommits = commitsOutside
    for (const { event } of schedule.events.slice(0, 50)) fake.dispatch(event)
    drainMicrotasks(host)
    expect(commitsInside).toBe(0)
    host.runUntil(() => false, virtualOriginMs + 10_000)
    expect(commitsOutside).toBe(mountCommits)
    expect(commitsInside).toBeGreaterThan(0)
  })

  it('throws after scheduling the commit of the scripted event', () => {
    const { host, measure, fake } = setUp({ ...baseProfile, throwAtEvent: 3 })
    fake.mount()
    for (const index of [0, 1, 2]) fake.dispatch(itemAt(schedule.events, index).event)
    expect(() => fake.dispatch(itemAt(schedule.events, 3).event)).toThrow('event 3')
    expect(fake.readDispatchCount()).toBe(4)
    const rendersBefore = measure.readCounts().renders
    drainMicrotasks(host)
    expect(measure.readCounts().renders).toBeGreaterThan(rendersBefore)
  })

  it('skips the scripted recompute and side effect', () => {
    const skipSideEffectId = 0
    const { host, measure, fake } = setUp({
      ...baseProfile,
      skipRecompute: 'followedOnline',
      skipSideEffectId,
    })
    fake.mount()
    for (const { event, touches } of schedule.events) {
      measure.countEvent(touches)
      fake.dispatch(event)
      drainMicrotasks(host)
    }
    const recomputes = measure.readRecomputes()
    expect(recomputes.followedOnline.actual).toBe(0)
    expect(recomputes.followedOnline.reference).toBeGreaterThan(0)
    expect(recomputes.visibleIds.actual).toBe(recomputes.visibleIds.reference)
    const expectations = expectSideEffectRuns(
      schedule.sideEffects,
      schedule.events.map(({ event }) => event),
    )
    const skipped = expectations.find(({ sideEffect }) => sideEffect.id === skipSideEffectId)
    expect(skipped?.runs).toBeGreaterThan(0)
    expect(measure.readSideEffectRuns(skipSideEffectId)).toBe(0)
    expect(listSideEffectMismatches(expectations, measure.readSideEffectRuns)).toHaveLength(1)
  })
})
