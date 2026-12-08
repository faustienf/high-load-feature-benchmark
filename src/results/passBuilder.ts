import type {
  Pass,
  PassScenario,
  ResultsByScale,
  RunResult,
  RunSummary,
  ScaleCell,
  ScenarioResults,
} from './passTypes.ts'
import { findScenarioResults, upsertScenarioResults } from './scenarioList.ts'

export type CellAddress = {
  scenario: PassScenario
  scale: number
  technology: string
}

const emptyCell: ScaleCell = { runs: [], failedRuns: 0 }

export function runSummaryOf(summary: RunSummary): RunSummary {
  return {
    totals: summary.totals,
    renders: summary.renders,
    recomputes: summary.recomputes,
    sideEffects: summary.sideEffects,
    delivery: summary.delivery,
    mainThread: summary.mainThread,
    eventCost: summary.eventCost,
    mount: summary.mount,
    deriveMs: summary.deriveMs,
    app: summary.app,
    mismatches: summary.mismatches,
    mismatchCount: summary.mismatchCount,
    maxLagMs: summary.maxLagMs,
    uiLatencyMs: summary.uiLatencyMs,
    environment: summary.environment,
  }
}

function laterOf(left: string, right: string) {
  return right > left ? right : left
}

function updateCell<P extends Pass>(
  pass: P,
  at: CellAddress,
  savedAt: string,
  update: (cell: ScaleCell) => ScaleCell,
): P {
  const current: ScenarioResults = findScenarioResults(pass.scenarios, at.scenario) ?? {
    scenario: at.scenario,
    savedAt,
    resultsByScale: {},
  }
  const scaleKey = String(at.scale)
  const cells = current.resultsByScale[scaleKey] ?? {}
  const resultsByScale: ResultsByScale = {
    ...current.resultsByScale,
    [scaleKey]: { ...cells, [at.technology]: update(cells[at.technology] ?? emptyCell) },
  }
  const next: ScenarioResults = {
    scenario: current.scenario,
    savedAt: laterOf(current.savedAt, savedAt),
    resultsByScale,
  }
  return { ...pass, scenarios: upsertScenarioResults(pass.scenarios, next) }
}

export function withRun<P extends Pass>(
  pass: P,
  at: CellAddress,
  run: RunResult,
  savedAt: string,
): P {
  return updateCell(pass, at, savedAt, (cell) => ({ ...cell, runs: [...cell.runs, run] }))
}

export function withFailedRun<P extends Pass>(pass: P, at: CellAddress, savedAt: string): P {
  return updateCell(pass, at, savedAt, (cell) => ({ ...cell, failedRuns: cell.failedRuns + 1 }))
}

export function mapCells<P extends Pass>(pass: P, map: (cell: ScaleCell) => ScaleCell): P {
  const scenarios = pass.scenarios.map((entry) => ({
    ...entry,
    resultsByScale: Object.fromEntries(
      Object.entries(entry.resultsByScale).map(([scale, cells]) => [
        scale,
        Object.fromEntries(
          Object.entries(cells).map(([technology, cell]) => [technology, map(cell)]),
        ),
      ]),
    ),
  }))
  return { ...pass, scenarios }
}
