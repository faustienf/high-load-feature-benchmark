import { toMeasuredRun } from '../../../src/analysis/runRecord.ts'
import { getAppSize } from '../../../src/core/appLoad.ts'
import { recordFromKeys } from '../../../src/core/recordFromKeys.ts'
import { defaultScenario } from '../../../src/core/scenario.ts'
import { createSchedule } from '../../../src/core/schedule.ts'
import { componentKinds, derivedNames } from '../../../src/core/types.ts'
import { benchChromeFlags, headlessFlag } from '../../../src/results/environment.ts'
import type {
  MeasuredPass,
  PassScenario,
  RunResult,
  RunSample,
  RunSummary,
  ScenarioResults,
} from '../../../src/results/passTypes.ts'
import { findPlannedScenario } from '../../../src/results/scenarioSet.ts'
import { currentVersions } from '../../../src/results/versions.ts'

export const placeholderFingerprint = `sha256:${'0'.repeat(64)}`
export const soundCommit = '0123456789abcdef0123456789abcdef01234567'
export const soundTechnologies = ['reference', 'zustand'] as const

const measuredAt = '2026-12-01T10:00:00.000Z'
const slowerScenario = 4

function publishedScenario(key: string): PassScenario {
  const planned = findPlannedScenario(key)
  if (planned === undefined) throw new Error(`no published scenario ${key}`)
  return planned.scenario
}

export const soundScenarios: readonly { scenario: PassScenario; scales: readonly number[] }[] = [
  { scenario: publishedScenario('users-400-cpu-1'), scales: [1, 2] },
  { scenario: publishedScenario(`users-400-cpu-${slowerScenario}`), scales: [1] },
]

function syntheticSamples(seconds: number, events: number): RunSample[] {
  return Array.from({ length: seconds }, (_, index) => ({
    events: Math.round(events / seconds),
    eventTimeMs: 0.1 + index / 100,
    loadPercent: 10 + index,
    backlog: 0,
    uiLatencyMs: 2,
  }))
}

function syntheticSummary(scheduled: number, scale: number): RunSummary {
  const renders = recordFromKeys(componentKinds, () => ({
    mounts: 1,
    renders: 2,
    wastedRenders: 0,
  }))
  return {
    totals: {
      events: scheduled,
      sideEffects: 3,
      mounts: componentKinds.length,
      renders: componentKinds.length * 2,
      wastedRenders: 0,
      recomputes: derivedNames.length * 4,
    },
    renders,
    recomputes: recordFromKeys(derivedNames, () => ({ actual: 4, reference: 4 })),
    sideEffects: { actual: 3, reference: 3 },
    delivery: { delivered: scheduled, scheduled, deliveredBoardEvents: scheduled },
    mainThread: { eventTimeMs: 0.12, peakLoadPercent: 14 },
    eventCost: {
      windowMs: 5000,
      boardEventTimeMs: 0.1,
      appEventTimeMs: 0.2,
      filterSortEventTimeMs: null,
    },
    mount: { timeMs: 25, heapMb: 1.5 },
    deriveMs: 1.2,
    app: getAppSize(scale),
    mismatches: [],
    mismatchCount: 0,
    maxLagMs: 3,
    uiLatencyMs: { p50: 2, p95: 3, max: 4 },
    environment: {
      buildMode: 'production',
      isGcExposed: true,
      isPreciseMemoryInfo: true,
      isHighlighting: false,
      wasHidden: false,
    },
  }
}

const scheduledByCell = new Map<string, number>()

function scheduledCountOf(scenario: PassScenario, scale: number) {
  const key = JSON.stringify([scenario, scale])
  const known = scheduledByCell.get(key)
  if (known !== undefined) return known
  const counted = createSchedule({ ...defaultScenario, ...scenario, scale }).events.length
  scheduledByCell.set(key, counted)
  return counted
}

function syntheticRun(scenario: PassScenario, scale: number): RunResult {
  const scheduled = scheduledCountOf(scenario, scale)
  const seconds = scenario.durationMs / 1000
  return toMeasuredRun(
    syntheticSummary(scheduled, scale),
    syntheticSamples(seconds, scheduled),
    scenario,
    measuredAt,
  )
}

function scenarioResults(scenario: PassScenario, scales: readonly number[]): ScenarioResults {
  return {
    scenario,
    savedAt: measuredAt,
    resultsByScale: Object.fromEntries(
      scales.map((scale) => [
        String(scale),
        Object.fromEntries(
          soundTechnologies.map((technology) => [
            technology,
            { runs: [syntheticRun(scenario, scale)], failedRuns: 0 },
          ]),
        ),
      ]),
    ),
  }
}

export function soundPass(workloadFingerprint = placeholderFingerprint): MeasuredPass {
  return {
    schemaVersion: 2,
    id: '2026-12-01-0123456',
    label: 'Chrome 143 on a test machine',
    harness: 'bench',
    note: 'A synthetic pass for the results checks.',
    versions: { ...currentVersions },
    workloadFingerprint,
    source: { commit: soundCommit, isDraft: false },
    build: { mode: 'production', react: '19.3.1', reactCompiler: true },
    environment: {
      browser: 'Chrome 143.0.7499.40',
      flags: [...benchChromeFlags, headlessFlag],
      os: 'macOS 15.1',
      cpuModel: 'Apple M2',
      memoryGb: 16,
      viewport: { width: 1040, height: 760 },
      devicePixelRatio: 2,
      crossOriginIsolated: true,
      timerResolutionMs: 0.005,
      isGcExposed: true,
      isPreciseMemoryInfo: true,
      rafHz: 60,
      cpuRatios: { [String(slowerScenario)]: 3.96 },
    },
    libraries: { reference: {}, zustand: { zustand: '5.1.0' } },
    scenarios: soundScenarios.map(({ scenario, scales }) => scenarioResults(scenario, scales)),
  }
}

export function soundPassJson(workloadFingerprint = placeholderFingerprint): unknown {
  return JSON.parse(JSON.stringify(soundPass(workloadFingerprint)))
}
