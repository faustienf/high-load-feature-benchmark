import { describe, expect, it } from 'vitest'
import runnerGolden from '../../../test/golden/runner.json' with { type: 'json' }
import { readScenario } from '../../core/scenario.ts'
import { createSchedule } from '../../core/schedule.ts'
import type { State } from '../../core/types.ts'
import { createMeasure } from '../measure.ts'
import { sha256Hex, toCanonicalJson } from '../testing/canonical.ts'
import { createFakeTechnology } from '../testing/fakeTechnology.ts'
import {
  runnerCaseParams,
  runnerCases,
  runnerSlackAfterDurationMs,
} from '../testing/runnerCases.ts'
import type { RunnerCase } from '../testing/runnerCases.ts'
import { createVirtualHost, virtualOriginMs } from '../testing/virtualHost.ts'
import { createRunner } from './createRunner.ts'
import type { HarnessSummary, LiveSample, ValidationPoint } from './createRunner.ts'

const fixtureSourcesByImportPath = import.meta.glob<string>(
  ['../../core/viewDiff.ts', '../testing/{fakeTechnology,runnerCases,virtualHost}.ts'],
  { query: '?raw', import: 'default', eager: true },
)

function fixtureSourceOf(repoPath: string) {
  const importPath = repoPath
    .replace(/^src\/core\//, '../../core/')
    .replace(/^src\/harness\/testing\//, '../testing/')
  const source = fixtureSourcesByImportPath[importPath]
  if (source === undefined) throw new Error(`runner fixture ${repoPath} is missing`)
  return source
}

const summaryExtras: ReadonlySet<string> = new Set([
  'mismatches',
  'unattributedCommits',
  'pacing',
  'hasDeadline',
])

type ValidationRecord =
  | Exclude<ValidationPoint, { kind: 'replay' }>
  | { kind: 'replay'; delivered: number; stateSha256: string }

type CaseOutcome = {
  summary: HarnessSummary | null
  doneAtMs: number | null
  samples: LiveSample[]
  points: { point: ValidationPoint; state: State }[]
}

async function recordValidation(point: ValidationPoint, state: State): Promise<ValidationRecord> {
  if (point.kind !== 'replay') return point
  return { ...point, stateSha256: await sha256Hex(toCanonicalJson(state)) }
}

function runOnVirtualClock(definition: RunnerCase) {
  const scenario = readScenario(runnerCaseParams(definition.scenario))
  const schedule = createSchedule(scenario)
  const host = createVirtualHost(definition.host)
  const measure = createMeasure({ host, isHighlighting: false })
  const fake = createFakeTechnology({
    clock: host,
    sink: measure,
    initialState: schedule.initialState,
    sideEffects: schedule.sideEffects,
    scale: scenario.scale,
    profile: definition.profile,
  })
  const outcome: CaseOutcome = { summary: null, doneAtMs: null, samples: [], points: [] }
  fake.mount()
  createRunner({
    host,
    measure,
    scenario,
    schedule,
    dispatch: (event) => fake.dispatch(event),
    pacing: 'realtime',
    hasDeadline: true,
    validate(state, point) {
      outcome.points.push({ point, state })
      return []
    },
    readEnvironment: () => ({ buildMode: 'production' }),
    onSample: (sample) => outcome.samples.push(sample),
    onDone(summary) {
      outcome.summary = summary
      outcome.doneAtMs = host.now()
    },
  })
  const limitMs = virtualOriginMs + scenario.durationMs + runnerSlackAfterDurationMs
  const hasFinished = host.runUntil(() => outcome.summary !== null, limitMs)
  return { outcome, hasFinished }
}

function comparableSummary(summary: HarnessSummary) {
  return Object.fromEntries(Object.entries(summary).filter(([key]) => !summaryExtras.has(key)))
}

function goldenCaseNamed(name: string) {
  const golden = runnerGolden.cases.find((each) => each.definition.name === name)
  if (golden === undefined) throw new Error(`runner golden has no case ${name}`)
  return golden
}

describe('runner golden fixtures', () => {
  it('match the files the golden was captured with', async () => {
    const expectedFiles = Object.entries(runnerGolden.fixtureFiles)
    const actualDigests = await Promise.all(
      expectedFiles.map(([path]) => sha256Hex(fixtureSourceOf(path))),
    )
    const combined = await sha256Hex(actualDigests.join('\n'))
    expect(combined, 'runner fixtures changed after capture, regenerate with the rig').toBe(
      runnerGolden.fixturesSha256,
    )
    expect(
      Object.fromEntries(expectedFiles.map(([path], index) => [path, actualDigests[index]])),
    ).toEqual(runnerGolden.fixtureFiles)
  })

  it('list the same cases as the golden', () => {
    const goldenDefinitions = runnerGolden.cases.map(({ definition }) => definition)
    expect(toCanonicalJson(runnerCases)).toBe(toCanonicalJson(goldenDefinitions))
  })
})

describe('runner on virtual clocks', () => {
  it.each(runnerCases.map((definition) => [definition.name, definition] as const))(
    '%s reproduces the golden bit for bit',
    async (name, definition) => {
      const { outcome, hasFinished } = runOnVirtualClock(definition)
      expect(hasFinished, 'run finished inside the virtual limit').toBe(true)
      if (outcome.summary === null) throw new Error(`${name} produced no summary`)
      const validations = await Promise.all(
        outcome.points.map(({ point, state }) => recordValidation(point, state)),
      )
      const actual = {
        summary: comparableSummary(outcome.summary),
        samples: outcome.samples,
        validations,
        doneAtMs: outcome.doneAtMs,
      }
      const golden = goldenCaseNamed(name)
      const expected = {
        summary: golden.summary,
        samples: golden.samples,
        validations: golden.validations,
        doneAtMs: golden.doneAtMs,
      }
      expect(JSON.parse(toCanonicalJson(actual))).toEqual(JSON.parse(toCanonicalJson(expected)))
      expect(toCanonicalJson(actual)).toBe(toCanonicalJson(expected))
    },
  )
})
