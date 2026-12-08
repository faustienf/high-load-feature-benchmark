import { scenarioParamNames } from '../../core/scenario.ts'
import type { FakeProfile } from './fakeTechnology.ts'
import type { VirtualHostOptions } from './virtualHost.ts'

export type RunnerCaseScenario = {
  users: number
  scale: number
  seconds: number
  rate: number
}

export type RunnerCaseProperty =
  | 'fullDelivery'
  | 'shortCostWindow'
  | 'deferredOwners'
  | 'cutOffWindowDelivered'
  | 'cutOffWindowMissed'
  | 'dispatchThrow'
  | 'faults'
  | 'hiddenWithHeap'

export type RunnerCase = {
  name: string
  scenario: RunnerCaseScenario
  host: VirtualHostOptions
  profile: FakeProfile
  property: RunnerCaseProperty
}

export const runnerSlackAfterDurationMs = 60_000

export const baseProfile: FakeProfile = {
  dispatchCostMs: { board: 0.125, app: 0.0625, filterSort: 1 },
  commitCostMs: 2 ** -7,
  deriveCostMs: 2 ** -8,
  mountCostMs: 25,
  commits: 'microtask',
  throwAtEvent: null,
  skipRecompute: null,
  skipSideEffectId: null,
}

function slowedBy(factor: number): FakeProfile {
  const { board, app, filterSort } = baseProfile.dispatchCostMs
  return {
    ...baseProfile,
    dispatchCostMs: { board: board * factor, app: app * factor, filterSort: filterSort * factor },
    commitCostMs: baseProfile.commitCostMs * factor,
    deriveCostMs: baseProfile.deriveCostMs * factor,
  }
}

const visibleHost: VirtualHostOptions = { hiddenAtMs: null, hasHeap: false }
const smallScenario: RunnerCaseScenario = { users: 60, scale: 1, seconds: 8, rate: 100 }

export const runnerCases: readonly RunnerCase[] = [
  {
    name: 'nominal',
    scenario: smallScenario,
    host: visibleHost,
    profile: baseProfile,
    property: 'fullDelivery',
  },
  {
    name: 'default',
    scenario: { users: 400, scale: 1, seconds: 30, rate: 500 },
    host: visibleHost,
    profile: baseProfile,
    property: 'fullDelivery',
  },
  {
    name: 'short',
    scenario: { users: 100, scale: 1, seconds: 3, rate: 500 },
    host: visibleHost,
    profile: baseProfile,
    property: 'shortCostWindow',
  },
  {
    name: 'deferred',
    scenario: { users: 100, scale: 1, seconds: 8, rate: 500 },
    host: visibleHost,
    profile: { ...baseProfile, commits: 'deferred' },
    property: 'deferredOwners',
  },
  {
    name: 'saturated',
    scenario: { users: 400, scale: 2, seconds: 12, rate: 500 },
    host: visibleHost,
    profile: slowedBy(32),
    property: 'cutOffWindowDelivered',
  },
  {
    name: 'overloaded',
    scenario: { users: 400, scale: 4, seconds: 8, rate: 500 },
    host: visibleHost,
    profile: slowedBy(64),
    property: 'cutOffWindowMissed',
  },
  {
    name: 'throws',
    scenario: smallScenario,
    host: visibleHost,
    profile: { ...baseProfile, throwAtEvent: 300 },
    property: 'dispatchThrow',
  },
  {
    name: 'faults',
    scenario: smallScenario,
    host: visibleHost,
    profile: { ...baseProfile, skipRecompute: 'followedOnline', skipSideEffectId: 0 },
    property: 'faults',
  },
  {
    name: 'hiddenHeap',
    scenario: { users: 60, scale: 1, seconds: 6, rate: 100 },
    host: { hiddenAtMs: 3000, hasHeap: true },
    profile: { ...baseProfile, mountCostMs: 160 },
    property: 'hiddenWithHeap',
  },
]

export function runnerCaseParams(scenario: RunnerCaseScenario): URLSearchParams {
  const names = scenarioParamNames
  return new URLSearchParams([
    [names.users, String(scenario.users)],
    [names.scale, String(scenario.scale)],
    [names.seconds, String(scenario.seconds)],
    [names.rate, String(scenario.rate)],
  ])
}
