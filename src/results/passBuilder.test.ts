import { describe, expect, it } from 'vitest'
import { getAppSize } from '../core/appLoad.ts'
import { recordFromKeys } from '../core/recordFromKeys.ts'
import { componentKinds, derivedNames } from '../core/types.ts'
import { mapCells, runSummaryOf, withFailedRun, withRun } from './passBuilder.ts'
import type { LegacyPass, PassScenario, RunResult, RunSummary } from './passTypes.ts'

const scenario: PassScenario = {
  durationMs: 1000,
  startScoreRate: 50,
  endScoreRate: 500,
  userCount: 1,
  cpuSlowdown: 1,
}

const empty: LegacyPass = {
  schemaVersion: 1,
  id: 'test',
  label: 'Test',
  harness: 'test',
  note: '',
  build: { mode: 'production', react: '19.3.1', reactCompiler: true },
  environment: { browser: 'Chrome 1', os: 'macOS', machine: 'Laptop' },
  libraries: { reference: {} },
  scenarios: [],
}

function runAt(measuredAt: string): RunResult {
  return {
    boardEventTimeMs: null,
    appEventTimeMs: null,
    filterSortEventTimeMs: null,
    endLoadPercent: null,
    mountTimeMs: null,
    mountHeapMb: null,
    deriveMs: null,
    delivered: 1,
    scheduled: 1,
    uiLatencyP95Ms: null,
    mismatchCount: 0,
    mismatches: [],
    wasHidden: false,
    measuredAt,
    details: null,
  }
}

const summary: RunSummary = {
  totals: { events: 1, sideEffects: 0, mounts: 1, renders: 1, wastedRenders: 0, recomputes: 0 },
  renders: recordFromKeys(componentKinds, () => ({ mounts: 0, renders: 0, wastedRenders: 0 })),
  recomputes: recordFromKeys(derivedNames, () => ({ actual: 0, reference: 0 })),
  sideEffects: { actual: 0, reference: 0 },
  delivery: { delivered: 1, scheduled: 1, deliveredBoardEvents: 1 },
  mainThread: { eventTimeMs: null, peakLoadPercent: 0 },
  eventCost: {
    windowMs: 0,
    boardEventTimeMs: null,
    appEventTimeMs: null,
    filterSortEventTimeMs: null,
  },
  mount: null,
  deriveMs: 0,
  app: getAppSize(1),
  mismatches: [],
  mismatchCount: 0,
  maxLagMs: 0,
  uiLatencyMs: null,
  environment: {
    buildMode: 'production',
    isGcExposed: false,
    isPreciseMemoryInfo: false,
    isHighlighting: false,
    wasHidden: false,
  },
}

describe('pass builder', () => {
  it('adds runs and failed runs to their cell and keeps the latest save time', () => {
    const at = { scenario, scale: 1, technology: 'reference' }
    let pass = withRun(empty, at, runAt('2026-12-01T10:00:00.000Z'), '2026-12-01T10:00:01.000Z')
    pass = withFailedRun(pass, at, '2026-12-01T10:00:05.000Z')
    pass = withRun(
      pass,
      { ...at, scale: 2 },
      runAt('2026-12-01T10:00:06.000Z'),
      '2026-12-01T10:00:02.000Z',
    )
    expect(pass.scenarios).toHaveLength(1)
    const [entry] = pass.scenarios
    expect(entry?.savedAt).toBe('2026-12-01T10:00:05.000Z')
    expect(entry?.resultsByScale['1']?.reference).toMatchObject({ failedRuns: 1 })
    expect(entry?.resultsByScale['1']?.reference?.runs).toHaveLength(1)
    expect(Object.keys(entry?.resultsByScale ?? {})).toEqual(['1', '2'])
    expect(empty.scenarios).toEqual([])
  })

  it('maps every cell', () => {
    const at = { scenario, scale: 1, technology: 'reference' }
    const pass = withRun(empty, at, runAt('2026-12-01T10:00:00.000Z'), '2026-12-01T10:00:00.000Z')
    const mapped = mapCells(pass, (cell) => ({ ...cell, failedRuns: 7 }))
    expect(mapped.scenarios[0]?.resultsByScale['1']?.reference?.failedRuns).toBe(7)
  })

  it('keeps only the stored summary fields of a harness summary', () => {
    const harnessSummary = {
      ...summary,
      unattributedCommits: 0,
      pacing: 'realtime',
      hasDeadline: true,
    }
    expect(runSummaryOf(harnessSummary)).toEqual(summary)
  })
})
