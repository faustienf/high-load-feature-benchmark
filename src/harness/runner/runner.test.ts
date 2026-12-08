import { describe, expect, it } from 'vitest'
import { readScenario } from '../../core/scenario.ts'
import { createSchedule } from '../../core/schedule.ts'
import type { BenchEvent } from '../../core/types.ts'
import { createMeasure } from '../measure.ts'
import type { Measure, MountReading } from '../measure.ts'
import { createFakeTechnology } from '../testing/fakeTechnology.ts'
import type { FakeProfile } from '../testing/fakeTechnology.ts'
import { baseProfile, runnerCaseParams } from '../testing/runnerCases.ts'
import { createVirtualHost, virtualOriginMs } from '../testing/virtualHost.ts'
import type { VirtualHost } from '../testing/virtualHost.ts'
import { createRunner, runStatusOf } from './createRunner.ts'
import type { HarnessSummary, LiveSample, RunPacing, Runner } from './createRunner.ts'

type RunSetup = {
  pacing?: RunPacing
  hasDeadline?: boolean
  profile?: FakeProfile
  dispatchWith?: (input: { host: VirtualHost; measure: Measure }) => (event: BenchEvent) => void
  whileRunning?: (input: { host: VirtualHost; runner: Runner }) => void
}

const smallScenario = readScenario(runnerCaseParams({ users: 60, scale: 1, seconds: 6, rate: 100 }))
const smallSchedule = createSchedule(smallScenario)
const slackMs = 60_000

function runSmall(setup: RunSetup = {}) {
  const host = createVirtualHost({ hiddenAtMs: null, hasHeap: false })
  const measure = createMeasure({ host, isHighlighting: false })
  const fake = createFakeTechnology({
    clock: host,
    sink: measure,
    initialState: smallSchedule.initialState,
    sideEffects: smallSchedule.sideEffects,
    scale: smallScenario.scale,
    profile: setup.profile ?? baseProfile,
  })
  const calls: string[] = []
  const samples: LiveSample[] = []
  const mounts: (MountReading | null)[] = []
  const outcome: { summary: HarnessSummary | null; doneAtMs: number } = {
    summary: null,
    doneAtMs: 0,
  }
  fake.mount()
  const runner = createRunner({
    host,
    measure,
    scenario: smallScenario,
    schedule: smallSchedule,
    dispatch: setup.dispatchWith?.({ host, measure }) ?? ((event) => fake.dispatch(event)),
    pacing: setup.pacing ?? 'realtime',
    hasDeadline: setup.hasDeadline ?? true,
    validate: () => [],
    readEnvironment: () => ({ buildMode: 'production' }),
    onMounted(mount) {
      calls.push('mounted')
      mounts.push(mount)
    },
    onStarted: () => calls.push('started'),
    onSample: (sample) => samples.push(sample),
    onFinishing: () => calls.push('finishing'),
    onDone(summary) {
      calls.push('done')
      outcome.summary = summary
      outcome.doneAtMs = host.now()
    },
  })
  setup.whileRunning?.({ host, runner })
  const limitMs = virtualOriginMs + smallScenario.durationMs + slackMs
  const hasFinished = host.runUntil(() => outcome.summary !== null, limitMs)
  return { ...outcome, hasFinished, calls, samples, mounts, host, runner }
}

function summaryOf(run: { summary: HarnessSummary | null }) {
  if (run.summary === null) throw new Error('the run produced no summary')
  return run.summary
}

function recordClockCommit(measure: Measure) {
  measure.recordCommit('clock', 'single', { seconds: 0 }, { isMount: false, isWasted: false })
}

function commitOnTasksPostedFromDispatchMicrotask(taskCount: number): RunSetup['dispatchWith'] {
  return ({ host, measure }) =>
    () => {
      function postTask(tasksLeft: number) {
        const task = host.createPipe()
        task.listen(() => {
          if (tasksLeft > 1) postTask(tasksLeft - 1)
          else recordClockCommit(measure)
        })
        task.post()
      }
      host.queueMicrotask(() => postTask(taskCount))
    }
}

describe('runner lifecycle', () => {
  it('mounts, starts, samples every second, settles and finishes clean', () => {
    const run = runSmall()
    const summary = summaryOf(run)
    expect(run.calls).toEqual(['mounted', 'started', 'finishing', 'done'])
    expect(run.mounts).toEqual([summary.mount])
    expect(run.samples.map(({ second }) => second)).toEqual([1, 2, 3, 4, 5, 6])
    expect(summary.delivery.delivered).toBe(smallSchedule.events.length)
    expect(summary.mismatchCount).toBe(0)
    expect(summary.unattributedCommits).toBe(0)
    expect(summary.pacing).toBe('realtime')
    expect(summary.hasDeadline).toBe(true)
    expect(runStatusOf(summary)).toBe('done')
  })

  it('attributes commits flushed by deferred callbacks', () => {
    const summary = summaryOf(runSmall({ profile: { ...baseProfile, commits: 'deferred' } }))
    expect(summary.unattributedCommits).toBe(0)
    expect(summary.totals.renders).toBeGreaterThan(0)
    expect(runStatusOf(summary)).toBe('done')
  })

  it('stops without a summary when stopped from outside', () => {
    const run = runSmall({
      whileRunning: ({ host, runner }) => host.setTimer(() => runner.stop(), 3000),
    })
    expect(run.hasFinished).toBe(false)
    expect(run.summary).toBeNull()
    expect(run.samples.length).toBeLessThan(3)
  })
})

describe('runner failures', () => {
  it('fails a started run from outside: one mismatch, the pump stops, the schedule seconds still run', () => {
    const run = runSmall({
      whileRunning: ({ host, runner }) =>
        host.setTimer(() => runner.fail('uncaught error: Error: boom'), 3000),
    })
    const summary = summaryOf(run)
    expect(summary.mismatches).toEqual(['uncaught error: Error: boom'])
    expect(summary.mismatchCount).toBe(1)
    expect(summary.delivery.delivered).toBeLessThan(summary.delivery.scheduled)
    expect(run.samples).toHaveLength(6)
    expect(run.samples.at(-1)?.events).toBe(0)
    expect(runStatusOf(summary)).toBe('failed')
  })

  it('finishes at once when the run fails before the stream starts', () => {
    const run = runSmall({
      whileRunning: ({ host, runner }) =>
        host.setTimer(() => runner.fail('uncaught error: Error: early'), 200),
    })
    const summary = summaryOf(run)
    expect(run.calls).toEqual(['mounted', 'finishing', 'done'])
    expect(run.samples).toEqual([])
    expect(run.doneAtMs - virtualOriginMs).toBeLessThan(smallScenario.warmupMs)
    expect(summary.mismatches).toEqual(['uncaught error: Error: early'])
    expect(summary.delivery.delivered).toBe(0)
    expect(summary.totals).toMatchObject({ events: 0, mounts: 0, renders: 0, recomputes: 0 })
    expect(runStatusOf(summary)).toBe('failed')
  })

  it('records a dispatch throw and stops delivering after it', () => {
    const summary = summaryOf(runSmall({ profile: { ...baseProfile, throwAtEvent: 40 } }))
    expect(summary.delivery.delivered).toBe(41)
    expect(summary.mismatchCount).toBe(1)
    expect(summary.mismatches[0]).toMatch(/^event 40 \(\w+\) threw during dispatch: Error: /)
  })

  it('counts commits that land outside every probe window and fails the run', () => {
    const summary = summaryOf(
      runSmall({
        dispatchWith:
          ({ host, measure }) =>
          () => {
            host.setTimer(() => {
              measure.recordCommit(
                'clock',
                'single',
                { seconds: 0 },
                {
                  isMount: false,
                  isWasted: false,
                },
              )
            }, 1)
          },
      }),
    )
    expect(summary.unattributedCommits).toBe(summary.delivery.delivered)
    expect(runStatusOf(summary)).toBe('failed')
  })
})

describe('commit attribution', () => {
  it.each(['realtime', 'drain'] as const)(
    'credits a commit on a task that a microtask of the dispatch posts, as React schedules a default-priority render (%s)',
    (pacing) => {
      const summary = summaryOf(
        runSmall({
          pacing,
          hasDeadline: pacing === 'realtime',
          dispatchWith: commitOnTasksPostedFromDispatchMicrotask(1),
        }),
      )
      expect(summary.delivery.delivered).toBe(summary.delivery.scheduled)
      expect(summary.totals.renders).toBe(summary.delivery.delivered)
      expect(summary.unattributedCommits).toBe(0)
    },
  )

  it('leaves a commit on a task that such a task posts in turn unattributed', () => {
    const summary = summaryOf(
      runSmall({
        pacing: 'drain',
        hasDeadline: false,
        dispatchWith: commitOnTasksPostedFromDispatchMicrotask(2),
      }),
    )
    expect(summary.totals.renders).toBe(summary.delivery.delivered)
    expect(summary.unattributedCommits).toBe(summary.delivery.delivered)
    expect(runStatusOf(summary)).toBe('failed')
  })

  it('credits such a later commit only when the window of a following event is open', () => {
    const summary = summaryOf(
      runSmall({ dispatchWith: commitOnTasksPostedFromDispatchMicrotask(2) }),
    )
    expect(summary.unattributedCommits).toBeGreaterThan(0)
    expect(summary.unattributedCommits).toBeLessThan(summary.delivery.delivered)
    expect(runStatusOf(summary)).toBe('failed')
  })
})

describe('runner pacing', () => {
  const slowProfile: FakeProfile = {
    ...baseProfile,
    dispatchCostMs: { board: 16, app: 16, filterSort: 16 },
  }

  it('cuts a slow technology off at the deadline', () => {
    const summary = summaryOf(runSmall({ profile: slowProfile }))
    expect(summary.delivery.delivered).toBeLessThan(summary.delivery.scheduled)
  })

  it('never cuts off without a deadline', () => {
    const summary = summaryOf(runSmall({ profile: slowProfile, hasDeadline: false }))
    expect(summary.delivery.delivered).toBe(summary.delivery.scheduled)
    expect(summary.hasDeadline).toBe(false)
  })

  it('drains without samples and commits exactly what a realtime run commits', () => {
    const realtime = runSmall()
    const drained = runSmall({ pacing: 'drain', hasDeadline: false })
    const summary = summaryOf(drained)
    expect(drained.samples).toEqual([])
    expect(summary.delivery.delivered).toBe(summary.delivery.scheduled)
    expect(summary.renders).toEqual(summaryOf(realtime).renders)
    expect(summary.recomputes).toEqual(summaryOf(realtime).recomputes)
    expect(summary.sideEffects).toEqual(summaryOf(realtime).sideEffects)
    expect(summary.unattributedCommits).toBe(0)
    expect(drained.doneAtMs).toBeLessThan(realtime.doneAtMs)
  })
})

describe('run status', () => {
  it('is done only for a full, clean, attributed run', () => {
    const summary = summaryOf(runSmall())
    expect(runStatusOf(summary)).toBe('done')
    expect(runStatusOf({ ...summary, mismatchCount: 1 })).toBe('failed')
    expect(runStatusOf({ ...summary, unattributedCommits: 1 })).toBe('failed')
    const short = { ...summary.delivery, delivered: summary.delivery.scheduled - 1 }
    expect(runStatusOf({ ...summary, delivery: short })).toBe('failed')
  })
})
