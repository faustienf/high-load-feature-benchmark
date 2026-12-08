import passJson from '../../../results/passes/legacy-poc/pass.json' with { type: 'json' }
import goldenJson from '../../../test/golden/analysis.json' with { type: 'json' }
import { loadPass, technologiesOf } from '../../results/loadPass.ts'
import type {
  Pass,
  PassScenario,
  ResultsByScale,
  RunResult,
  RunSample,
  ScaleCell,
} from '../../results/passTypes.ts'
import { findScenarioResults } from '../../results/scenarioList.ts'
import type { CellIssues, CellStats } from '../cellStats.ts'
import { valueUnits } from '../formatValue.ts'
import type { ValueUnit } from '../formatValue.ts'
import type { ScaleVerdict } from '../scaleVerdicts.ts'
import type { Spread } from '../spread.ts'
import { originalRules } from '../scoringRules.ts'
import type { OriginalFactor } from '../scoringRules.ts'
import type { ScoreFactor } from '../severity.ts'
import type { UserCountSlope } from '../userCountSlope.ts'
import type { RecomputeTotals } from '../workPerEvent.ts'

export type GoldenCell = {
  stats: CellStats | null
  issues: CellIssues
  detailsRunIndex: number | null
  deliveredPercentByRun: number[]
  heapExcludedByRun: boolean[]
  endLoadPercentFromSamples: number | null
  work: RecomputeTotals | null
}

export type GoldenScoreRow = {
  technology: string
  score: { severity: number; text: string; note: string | null } | null
  blocks: Array<Array<number | null> | null>
  deciding: Array<Array<ScoreFactor | null> | null>
  loadPercent: Array<Array<number | null> | null>
}

export type GoldenScoreboard = {
  scales: number[]
  rows: GoldenScoreRow[]
}

export type BaselineFactor = 'eventTime' | 'filterSort' | 'mountTime' | 'recomputes'

type TwoLevelRecord<Value> = Record<string, Record<string, Value>>

export type GoldenAnalysis = {
  cells: TwoLevelRecord<GoldenCell>
  detailsAtScale: Record<string, string[]>
  largestDetailsScale: number | null
  smallestDetailsScale: number | null
  verdicts: ScaleVerdict[]
  readings: TwoLevelRecord<Record<OriginalFactor, Array<number | null>>>
  baselines: TwoLevelRecord<Record<BaselineFactor, string | null>>
  scoreboards: Record<string, GoldenScoreboard>
}

type GoldenScenario = GoldenAnalysis & {
  scenario: PassScenario
  savedAt: string
  schedule: { scheduleSeconds: number; bucketCount: number }
  isNormalized: boolean
}

type CellAddress = { scale: number; technology: string }

type ResultsEdit = CellAddress &
  (
    | { op: 'setRunFields'; run: number; fields: Partial<RunResult> }
    | { op: 'setFailedRuns'; failedRuns: number }
    | { op: 'moveDetails'; from: number; to: number }
    | { op: 'copyDetails'; from: number; to: number }
    | { op: 'clearDetails'; run: number }
    | { op: 'setSampleLoads'; run: number; from: number; loads: number[] }
    | { op: 'replaceCell'; failedRuns: number }
    | { op: 'deleteCell' }
  )

type ScenarioBase = Pick<PassScenario, 'userCount' | 'cpuSlowdown'>

type GoldenVariant = GoldenAnalysis & {
  name: string
  base: ScenarioBase
  durationMs?: number
  edits: ResultsEdit[]
}

type AnalysisGolden = {
  technologies: string[]
  derivedNames: string[]
  factors: string[]
  factorSets: Record<string, ScoreFactor[]>
  severityGrid: Record<string, Array<[number, number]>>
  spreadGrid: Array<[number[], Spread | null]>
  format: Record<string, Array<[number, string]>>
  scenarios: GoldenScenario[]
  variants: GoldenVariant[]
  userCountSlopes: {
    scale: number
    cpuSlowdown: number
    userCounts: number[]
    byTechnology: TwoLevelRecord<UserCountSlope | null>
  }
}

export type GoldenCase = {
  name: string
  durationMs: number
  cpuSlowdown: number
  results: ResultsByScale
  golden: GoldenAnalysis
}

const goldenKeys = [
  'technologies',
  'derivedNames',
  'factors',
  'factorSets',
  'severityGrid',
  'spreadGrid',
  'format',
  'scenarios',
  'variants',
  'userCountSlopes',
] as const

function isOriginalFactor(name: string): name is OriginalFactor {
  return originalRules.factors.some((factor) => factor === name)
}

function isValueUnit(name: string): name is ValueUnit {
  return valueUnits.some((unit) => unit === name)
}

function readAnalysisGolden(json: unknown): AnalysisGolden {
  if (typeof json !== 'object' || json === null)
    throw new TypeError('the analysis golden is not an object')
  const missing = goldenKeys.filter((key) => !Object.hasOwn(json, key))
  if (missing.length > 0) throw new TypeError(`the analysis golden misses ${missing.join(', ')}`)
  return json as AnalysisGolden
}

export const migratedPass: Pass = loadPass(passJson)

export const analysisGolden = readAnalysisGolden(goldenJson)

export const technologies = technologiesOf(migratedPass)

function keyedGrids<Key extends string, Grid>(
  grids: Readonly<Record<string, Grid>>,
  isKnownKey: (key: string) => key is Key,
): Array<{ key: Key; grid: Grid }> {
  return Object.entries(grids).map(([key, grid]) => {
    if (!isKnownKey(key)) throw new TypeError(`the golden has an unknown key ${key}`)
    return { key, grid }
  })
}

export const severityGridCases = keyedGrids(analysisGolden.severityGrid, isOriginalFactor)

export const formatGridCases = keyedGrids(analysisGolden.format, isValueUnit)

function scenarioLabel({ userCount, cpuSlowdown }: ScenarioBase) {
  return `${userCount} users, CPU x${cpuSlowdown}`
}

export function passScenarioLike(base: ScenarioBase) {
  const match = migratedPass.scenarios.find(
    ({ scenario }) =>
      scenario.userCount === base.userCount && scenario.cpuSlowdown === base.cpuSlowdown,
  )
  if (match === undefined) throw new Error(`the pass has no scenario for ${scenarioLabel(base)}`)
  return match
}

export function mapScaleCells<Cell, Result>(
  byScale: Readonly<Record<string, Readonly<Record<string, Cell>>>>,
  describe: (cell: Cell) => Result,
): Record<string, Record<string, Result>> {
  const mapRow = (cells: Readonly<Record<string, Cell>>) =>
    Object.fromEntries(Object.entries(cells).map(([key, cell]) => [key, describe(cell)]))
  return Object.fromEntries(Object.entries(byScale).map(([scale, cells]) => [scale, mapRow(cells)]))
}

function replaceRun(cell: ScaleCell, index: number, update: (run: RunResult) => RunResult) {
  return { ...cell, runs: cell.runs.map((run, at) => (at === index ? update(run) : run)) }
}

function withSampleLoads(run: RunResult, from: number, loads: readonly number[]): RunResult {
  if (run.details === null) throw new Error('only a run with details has samples')
  const samples = run.details.samples.map((sample, index): RunSample => ({
    ...sample,
    loadPercent: loads[index - from] ?? sample.loadPercent,
  }))
  return { ...run, details: { ...run.details, samples } }
}

function detailsAt(cell: ScaleCell, index: number) {
  return cell.runs[index]?.details ?? null
}

function editedCell(cell: ScaleCell | undefined, edit: ResultsEdit): ScaleCell | null {
  if (edit.op === 'deleteCell') return null
  if (edit.op === 'replaceCell') return { runs: [], failedRuns: edit.failedRuns }
  if (cell === undefined) throw new Error(`no cell at scale ${edit.scale}, ${edit.technology}`)
  switch (edit.op) {
    case 'setFailedRuns':
      return { ...cell, failedRuns: edit.failedRuns }
    case 'setRunFields':
      return replaceRun(cell, edit.run, (run) => ({ ...run, ...edit.fields }))
    case 'copyDetails':
      return replaceRun(cell, edit.to, (run) => ({ ...run, details: detailsAt(cell, edit.from) }))
    case 'clearDetails':
      return replaceRun(cell, edit.run, (run) => ({ ...run, details: null }))
    case 'moveDetails': {
      const moved = replaceRun(cell, edit.to, (run) => ({
        ...run,
        details: detailsAt(cell, edit.from),
      }))
      return replaceRun(moved, edit.from, (run) => ({ ...run, details: null }))
    }
    case 'setSampleLoads':
      return replaceRun(cell, edit.run, (run) => withSampleLoads(run, edit.from, edit.loads))
  }
}

function applyEdit(results: ResultsByScale, edit: ResultsEdit): ResultsByScale {
  const cells: Record<string, ScaleCell> = { ...results[edit.scale] }
  const next = editedCell(cells[edit.technology], edit)
  if (next === null) delete cells[edit.technology]
  else cells[edit.technology] = next
  return { ...results, [edit.scale]: cells }
}

function scenarioCase(golden: GoldenScenario): GoldenCase {
  const entry = findScenarioResults(migratedPass.scenarios, golden.scenario)
  if (entry === null)
    throw new Error(`the pass has no scenario for ${scenarioLabel(golden.scenario)}`)
  return {
    name: scenarioLabel(golden.scenario),
    durationMs: entry.scenario.durationMs,
    cpuSlowdown: entry.scenario.cpuSlowdown,
    results: entry.resultsByScale,
    golden,
  }
}

function variantCase(golden: GoldenVariant): GoldenCase {
  const entry = passScenarioLike(golden.base)
  return {
    name: `${golden.name} (${scenarioLabel(golden.base)})`,
    durationMs: golden.durationMs ?? entry.scenario.durationMs,
    cpuSlowdown: entry.scenario.cpuSlowdown,
    results: golden.edits.reduce(applyEdit, entry.resultsByScale),
    golden,
  }
}

export const goldenCases: readonly GoldenCase[] = [
  ...analysisGolden.scenarios.map(scenarioCase),
  ...analysisGolden.variants.map(variantCase),
]
