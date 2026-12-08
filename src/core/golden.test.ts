import { beforeAll, describe, expect, it } from 'vitest'
import edgeGolden from '../../test/golden/schedule-edges.json' with { type: 'json' }
import scheduleGolden from '../../test/golden/schedule.json' with { type: 'json' }
import viewsGolden from '../../test/golden/views.json' with { type: 'json' }
import { computePresenceCounts, computeTotalScore, topCount } from './derive.ts'
import { readScenario } from './scenario.ts'
import { createSchedule } from './schedule.ts'
import { expectSideEffectRuns, sumExpectedRuns } from './sideEffects.ts'
import { replayEvents } from './state.ts'
import { countBoardTicks } from './ticks.ts'
import { appEventTypes, derivedNames, eventTypes, sideEffectKinds } from './types.ts'
import type { EventType, Schedule, ScheduledEvent, State } from './types.ts'
import { computeExpectedViews } from './views.ts'

function canonicalJson(value: unknown): string {
  if (value === undefined) throw new TypeError('undefined has no canonical form')
  if (typeof value === 'number' && !Number.isFinite(value)) throw new TypeError(`${value}`)
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`
  if (typeof value !== 'object' || value === null) return JSON.stringify(value)
  const members = Object.keys(value)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonicalJson(Reflect.get(value, key))}`)
  return `{${members.join(',')}}`
}

async function sha256(text: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function sha256Lines(values: readonly unknown[]) {
  return sha256(values.map(canonicalJson).join('\n'))
}

function countBy(keys: readonly string[], values: Iterable<string>) {
  const counts = new Map(keys.map((key) => [key, 0]))
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1)
  return Object.fromEntries(counts)
}

const appTypes = new Set<EventType>(appEventTypes)

function countEventsOfType(schedule: Schedule, type: EventType) {
  return schedule.events.filter(({ event }) => event.type === type).length
}

function isAppEvent({ event }: ScheduledEvent) {
  return appTypes.has(event.type)
}

async function digestState(state: State) {
  return {
    userCount: state.users.length,
    presenceCounts: computePresenceCounts(state.users),
    totalScore: computeTotalScore(state.users),
    usersSha256: await sha256(canonicalJson(state.users)),
    followedCount: state.followedIds.length,
    followedIdsSha256: await sha256(canonicalJson(state.followedIds)),
    featureCount: state.features.length,
    featuresSha256: await sha256(canonicalJson(state.features)),
    filter: state.filter,
    sort: state.sort,
    selectedId: state.selectedId,
    isLeaderboardOpen: state.isLeaderboardOpen,
    clockSeconds: state.clockSeconds,
    unread: state.unread,
    stateSha256: await sha256(canonicalJson(state)),
  }
}

async function digestViews(state: State, scale: number) {
  const views = computeExpectedViews(state, scale)
  const plain = Object.fromEntries(
    Object.entries(views).map(([kind, byKey]) => [kind, Object.fromEntries(byKey)]),
  )
  return {
    viewsSha256: await sha256(canonicalJson(plain)),
    instances: {
      card: views.card.size,
      leaderboardRow: views.leaderboardRow.size,
      appComponent: views.appComponent.size,
    },
  }
}

function listVerifiedStates(schedule: Schedule) {
  return [
    { at: 'initial', eventIndex: 0, state: schedule.initialState },
    ...schedule.checkpoints.map(({ eventIndex, state }) => ({
      at: 'checkpoint',
      eventIndex,
      state,
    })),
    { at: 'final', eventIndex: schedule.events.length, state: schedule.finalState },
  ]
}

type ScheduleDigestGolden = {
  scenario: unknown
  totalEvents: number
  boardEvents: number
  boardTicks: number
  appEvents: number
  eventCountsByType: unknown
  requestsInFlightAtEnd: number
  checkpoints: ReadonlyArray<{ stateSha256: string }>
  referenceRecomputes: unknown
  referenceRecomputesTotal: number
  sideEffects: { count: number; byKind: unknown; sha256: string; expectedRuns: number }
  unreadAtMs: { count: number; sha256: string }
  initialState: { firstUsers: readonly unknown[]; followedIds: unknown }
  finalState: { stateSha256: string }
  streamSha256: string
  eventPayloadSha256: string
  firstEvents: readonly unknown[]
}

type ScheduleCase = {
  name: string
  params: URLSearchParams
  schedule: ScheduleDigestGolden
  views: readonly unknown[]
}

function findViewStates(userCount: number, scale: number) {
  const found = viewsGolden.cases.find(
    ({ scenario }) => scenario.userCount === userCount && scenario.scale === scale,
  )
  if (found === undefined) throw new Error(`no views golden for ${userCount} users, scale ${scale}`)
  return found.states
}

function toParams(values: Readonly<Record<string, number | undefined>>) {
  const entries = Object.entries(values).flatMap(([name, value]) =>
    value === undefined ? [] : [[name, String(value)]],
  )
  return new URLSearchParams(entries)
}

const sweepCases: ScheduleCase[] = scheduleGolden.cases.map((schedule) => {
  const { userCount, scale } = schedule.scenario
  return {
    name: `${userCount} users at scale ${scale}`,
    params: toParams({ users: userCount, scale }),
    schedule,
    views: findViewStates(userCount, scale),
  }
})

const edgeCases: ScheduleCase[] = edgeGolden.cases.map(({ params, schedule, views }) => ({
  name: `edge case ${toParams(params)}`,
  params: toParams(params),
  schedule,
  views,
}))

describe('schedule goldens', () => {
  it('covers 100, 400 and 1600 users at scales 1 to 4', () => {
    const covered = scheduleGolden.cases.map(({ scenario }) => [scenario.userCount, scenario.scale])
    expect(covered).toEqual(
      [100, 400, 1600].flatMap((users) => [1, 2, 3, 4].map((s) => [users, s])),
    )
  })

  it('covers tiny boards and non-default seconds, rates and CPU slowdowns', () => {
    const defaults = readScenario(new URLSearchParams())
    const scenarios = edgeCases.map(({ params }) => readScenario(params))
    expect(scenarios.some(({ userCount }) => userCount < topCount)).toBe(true)
    expect(scenarios.some(({ durationMs }) => durationMs !== defaults.durationMs)).toBe(true)
    expect(scenarios.some(({ endScoreRate }) => endScoreRate === defaults.startScoreRate)).toBe(
      true,
    )
    expect(scenarios.some(({ cpuSlowdown }) => cpuSlowdown !== defaults.cpuSlowdown)).toBe(true)
  })

  it('shares the scenario defaults', () => {
    const { warmupMs, durationMs, startScoreRate, endScoreRate, cpuSlowdown } = readScenario(
      new URLSearchParams(),
    )
    expect({ warmupMs, durationMs, startScoreRate, endScoreRate, cpuSlowdown }).toEqual(
      scheduleGolden.defaults,
    )
  })
})

describe.each([...sweepCases, ...edgeCases])(
  'schedule for $name',
  ({ params, schedule: golden, views }) => {
    const scenario = readScenario(params)
    let schedule: Schedule

    beforeAll(() => {
      schedule = createSchedule(scenario)
    }, 30_000)

    it('reads the scenario from url params', () => {
      expect(scenario).toEqual(golden.scenario)
    })

    it('emits the golden number of events of each type', () => {
      const types = schedule.events.map(({ event }) => event.type)
      expect(countBy(eventTypes, types)).toEqual(golden.eventCountsByType)
      expect(schedule.events).toHaveLength(golden.totalEvents)
    })

    it('splits the golden board and app events', () => {
      const appEvents = schedule.events.filter(isAppEvent).length
      expect(appEvents).toBe(golden.appEvents)
      expect(schedule.events.length - appEvents).toBe(golden.boardEvents)
      expect(countBoardTicks(scenario)).toBe(golden.boardTicks)
    })

    it('leaves the golden number of requests in flight at the end', () => {
      const started = countEventsOfType(schedule, 'requestStart')
      const done = countEventsOfType(schedule, 'requestDone')
      expect(started - done).toBe(golden.requestsInFlightAtEnd)
    })

    it('keeps events in time order', () => {
      const times = schedule.events.map(({ atMs }) => atMs)
      expect(times.every((atMs, index) => index === 0 || (times[index - 1] ?? 0) <= atMs)).toBe(
        true,
      )
    })

    it('places the golden checkpoints with the golden states', async () => {
      const checkpoints = await Promise.all(
        schedule.checkpoints.map(async ({ eventIndex, atMs, state }) => ({
          eventIndex,
          atMs,
          stateSha256: await sha256(canonicalJson(state)),
        })),
      )
      expect(checkpoints).toEqual(golden.checkpoints)
    })

    it('replays the events into every checkpoint state and the final state', async () => {
      const replayedCheckpoints = await Promise.all(
        schedule.checkpoints.map(({ eventIndex }) =>
          sha256(canonicalJson(replayEvents(schedule.initialState, schedule.events, eventIndex))),
        ),
      )
      const replayedFinal = replayEvents(schedule.initialState, schedule.events)
      expect(replayedCheckpoints).toEqual(golden.checkpoints.map(({ stateSha256 }) => stateSha256))
      expect(await sha256(canonicalJson(replayedFinal))).toBe(golden.finalState.stateSha256)
    })

    it('touches the golden number of derived values', () => {
      const touched = countBy(
        derivedNames,
        schedule.events.flatMap(({ touches }) => touches),
      )
      const total = Object.values(touched).reduce((sum, count) => sum + count, 0)
      expect(touched).toEqual(golden.referenceRecomputes)
      expect(total).toBe(golden.referenceRecomputesTotal)
    })

    it('creates the golden side effects', async () => {
      const { sideEffects } = schedule
      expect(sideEffects).toHaveLength(golden.sideEffects.count)
      expect(
        countBy(
          sideEffectKinds,
          sideEffects.map(({ kind }) => kind),
        ),
      ).toEqual(golden.sideEffects.byKind)
      expect(await sha256Lines(sideEffects)).toBe(golden.sideEffects.sha256)
    })

    it('expects the golden number of side-effect runs', () => {
      const delivered = schedule.events.map(({ event }) => event)
      const expectations = expectSideEffectRuns(schedule.sideEffects, delivered)
      expect(sumExpectedRuns(expectations)).toBe(golden.sideEffects.expectedRuns)
    })

    it('records the golden unread times', async () => {
      expect(schedule.unreadAtMs).toHaveLength(golden.unreadAtMs.count)
      expect(await sha256(canonicalJson(schedule.unreadAtMs))).toBe(golden.unreadAtMs.sha256)
    })

    it('starts from the golden initial state', async () => {
      const { firstUsers, followedIds, ...digest } = golden.initialState
      expect(await digestState(schedule.initialState)).toEqual(digest)
      expect(schedule.initialState.users.slice(0, firstUsers.length)).toEqual(firstUsers)
      expect(schedule.initialState.followedIds).toEqual(followedIds)
    })

    it('ends in the golden final state', async () => {
      expect(await digestState(schedule.finalState)).toEqual(golden.finalState)
    })

    it('starts with the golden first events', () => {
      const firstEvents = schedule.events.slice(0, golden.firstEvents.length)
      expect(firstEvents).toEqual(golden.firstEvents)
    })

    it('produces the golden event stream', async () => {
      const payload = schedule.events.map(({ atMs, event }) => ({ atMs, event }))
      expect(await sha256Lines(schedule.events)).toBe(golden.streamSha256)
      expect(await sha256Lines(payload)).toBe(golden.eventPayloadSha256)
    })

    it('expects the golden views at the start, every checkpoint and the end', async () => {
      const digests = await Promise.all(
        listVerifiedStates(schedule).map(async ({ at, eventIndex, state }) => ({
          at,
          eventIndex,
          ...(await digestViews(state, scenario.scale)),
        })),
      )
      expect(digests).toEqual(views)
    })
  },
)
