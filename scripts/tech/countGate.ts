import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { defaultScenario } from '../../src/core/scenario.ts'
import { derivedNames } from '../../src/core/types.ts'
import type { DerivedName } from '../../src/core/types.ts'
import { gateCells, goldenRunsAt, readGoldenCounts } from '../../src/harness/goldenCounts.ts'
import type { GoldenCounts } from '../../src/harness/goldenCounts.ts'
import {
  buildPinnedCounts,
  describeCell,
  firstCountsDivergence,
  isSameCell,
  pinnedCountsFile,
  readPinnedCounts,
  serializePinnedCounts,
} from '../../src/harness/pinnedCounts.ts'
import type {
  CellCounts,
  GateCell,
  PinnedCell,
  PinnedCounts,
} from '../../src/harness/pinnedCounts.ts'
import type { RunPacing } from '../../src/harness/runner/pacing.ts'
import type { ErrorCode, Failure } from './errorCodes.ts'
import { displayPath, repoRoot } from './technologyFolder.ts'
import type { TechnologyFolder } from './technologyFolder.ts'
import { binary, cacheDirOf, meaningfulLines, runTool } from './toolSteps.ts'

const gateSpecs = ['e2e/technology-smoke.e2e.ts', 'e2e/count-gate.e2e.ts']
const smokeSpec = 'technology-smoke.e2e.ts'
const realtimeGateCell: GateCell = {
  users: defaultScenario.userCount,
  scale: defaultScenario.scale,
}

export type CountsChange = 'written' | 'rewritten' | 'unchanged'

export type MeasuredCounts = {
  pinned: PinnedCounts
  change: CountsChange
  file: string
  text: string
}

export type GateResult = { failure: Failure } | MeasuredCounts

export type GatePolicy = {
  isHeldToReference: boolean
  timerMovedValues: readonly DerivedName[]
}

type JsonResult = { status?: string; errors?: { message?: string }[] }
type JsonSpec = { title: string; file?: string; ok: boolean; tests?: { results?: JsonResult[] }[] }
type JsonSuite = { title?: string; file?: string; specs?: JsonSpec[]; suites?: JsonSuite[] }
export type JsonReport = { suites?: JsonSuite[]; errors?: { message?: string }[] }

type FailedSpec = { file: string; title: string; message: string }

export function readGolden(): GoldenCounts {
  return readGoldenCounts(
    JSON.parse(readFileSync(join(repoRoot, 'test/golden/counts.json'), 'utf8')),
  )
}

export function pinnedCountsPath(folder: TechnologyFolder) {
  return join(folder.dir, pinnedCountsFile)
}

export function readPinnedCountsOf(folder: TechnologyFolder): PinnedCounts | null | Failure {
  const file = pinnedCountsPath(folder)
  if (!existsSync(file)) return null
  try {
    return readPinnedCounts(JSON.parse(readFileSync(file, 'utf8')), folder.id)
  } catch (error) {
    return {
      code: 'E-COUNTS',
      where: displayPath(file),
      message: `the pinned counts do not load: ${error instanceof Error ? error.message : String(error)}`,
      expected: 'the file verify:tech writes; rewrite it with --rewrite-counts',
    }
  }
}

export function isFailure(value: unknown): value is Failure {
  return typeof value === 'object' && value !== null && 'code' in value && 'message' in value
}

function failedSpecs(suites: readonly JsonSuite[], file = ''): FailedSpec[] {
  return suites.flatMap((suite) => {
    const suiteFile = suite.file ?? file
    const own = (suite.specs ?? [])
      .filter((spec) => !spec.ok)
      .map((spec) => {
        const errors = (spec.tests ?? [])
          .flatMap((each) => each.results ?? [])
          .flatMap((result) => result.errors ?? [])
        const message =
          errors.map((error) => error.message ?? '').find((text) => text.length > 0) ?? 'failed'
        return { file: spec.file ?? suiteFile, title: spec.title, message }
      })
    return [...own, ...failedSpecs(suite.suites ?? [], suiteFile)]
  })
}

function firstLine(text: string) {
  return (
    text
      .split('\n')
      .find((line) => line.trim().length > 0)
      ?.trim() ?? text
  )
}

function readRecorded(dir: string, cell: GateCell, pace: RunPacing): CellCounts | null {
  const file = join(dir, `${cell.users}x${cell.scale}-${pace}.json`)
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as CellCounts) : null
}

type Comparison = {
  code: ErrorCode
  source: string
  cell: GateCell
  timerMovedValues: readonly DerivedName[]
}

function divergenceFailure(
  { code, source, cell, timerMovedValues }: Comparison,
  expected: CellCounts,
  actual: CellCounts,
): Failure | null {
  const divergence = firstCountsDivergence(expected, actual, timerMovedValues)
  if (divergence === null) return null
  return {
    code,
    where: `${describeCell(cell)}: ${divergence.path}`,
    message: `the count differs from ${source}`,
    expected: String(divergence.expected),
    actual: String(divergence.actual),
  }
}

function browserFailure(code: ErrorCode, failed: FailedSpec, more: readonly FailedSpec[]): Failure {
  return {
    code,
    where: `${failed.file} › ${failed.title}`,
    message: firstLine(failed.message),
    details: more.map((each) => `${each.file} › ${each.title}`),
  }
}

export function smokeFailureOf(report: JsonReport | null): Failure | null {
  const smokeFailures = failedSpecs(report?.suites ?? []).filter((spec) =>
    spec.file.endsWith(smokeSpec),
  )
  const [first] = smokeFailures
  return first === undefined ? null : browserFailure('E-SMOKE', first, smokeFailures.slice(1))
}

export type BrowserRun = {
  report: JsonReport | null
  status: number
  output: string
  cells: readonly GateCell[]
  measured: readonly GateCell[]
}

export function browserFailureOf(run: BrowserRun): Failure | null {
  const failed = failedSpecs(run.report?.suites ?? [])
  const [firstFailed] = failed
  if (firstFailed !== undefined) return browserFailure('E-BROWSER', firstFailed, failed.slice(1))
  const missing = run.cells.filter((cell) => !run.measured.some((each) => isSameCell(each, cell)))
  if (run.status === 0 && missing.length === 0) return null
  return {
    code: 'E-BROWSER',
    where: 'playwright',
    message:
      missing.length > 0
        ? `no count was recorded for ${missing.map(describeCell).join('; ')}`
        : `playwright ended with status ${run.status}`,
    details: [
      ...(run.report?.errors ?? []).map((error) => firstLine(error.message ?? '')),
      ...meaningfulLines(run.output, 6),
    ],
  }
}

function readReport(file: string): JsonReport | null {
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as JsonReport) : null
}

export type RecordedCounts = (cell: GateCell, pace: RunPacing) => CellCounts | null

export type GateJudgement = GatePolicy & {
  technology: string
  golden: GoldenCounts
  pinned: PinnedCounts | null
  pinnedFile: string
  read: RecordedCounts
}

function pacingFailure(
  cells: readonly GateCell[],
  read: RecordedCounts,
  timerMovedValues: readonly DerivedName[],
): Failure | null {
  const cell = cells.find((each) => isSameCell(each, realtimeGateCell))
  if (cell === undefined) return null
  const realtime = read(cell, 'realtime')
  const drain = read(cell, 'drain')
  if (realtime === null || drain === null) return null
  const source = 'the realtime count of the same cell'
  return divergenceFailure({ code: 'E-PACING', source, cell, timerMovedValues }, realtime, drain)
}

function goldenFailure(input: GateJudgement, cell: GateCell, counts: CellCounts): Failure | null {
  for (const run of goldenRunsAt(input.technology, cell, input.golden)) {
    const source = `the golden ${run.row} row in test/golden/counts.json`
    const { timerMovedValues } = input
    const comparison: Comparison = { code: 'E-GOLDEN', source, cell, timerMovedValues }
    const failure = divergenceFailure(comparison, run.counts, counts)
    if (failure !== null) return failure
  }
  return null
}

function sideEffectsFailure(cell: GateCell, counts: CellCounts): Failure | null {
  const { actual, reference } = counts.sideEffects
  if (actual === reference) return null
  return {
    code: 'E-SIDE-EFFECTS',
    where: `${describeCell(cell)}: sideEffects.actual`,
    message: 'side effects must run exactly once per requestDone of their feature',
    expected: String(reference),
    actual: String(actual),
  }
}

function recomputesFailure(input: GatePolicy, cell: GateCell, counts: CellCounts): Failure | null {
  for (const name of derivedNames) {
    const { actual, reference } = counts.recomputes[name]
    const isBelow = actual < reference
    const isHeldToReference = input.isHeldToReference && !input.timerMovedValues.includes(name)
    if (!isBelow && (!isHeldToReference || actual === reference)) continue
    return {
      code: 'E-RECOMPUTES',
      where: `${describeCell(cell)}: recomputes.${name}.actual`,
      message: isBelow
        ? `${name} is recomputed less often than its inputs change`
        : `${name} must be recomputed exactly when one of its inputs changes, unless meta.ts declares no-input-memo or fixed-inputs, or lists ${name} in timerMovedValues with library-timer, approved by the owner in timerMovedApprovals of src/harness/goldenCounts.ts`,
      expected: isBelow ? `at least ${reference}` : String(reference),
      actual: String(actual),
    }
  }
  return null
}

function pinnedCellFailure(
  input: GateJudgement,
  cell: GateCell,
  counts: CellCounts,
): Failure | null {
  if (input.pinned === null) return null
  const pinnedCell = input.pinned.cells.find((each) => isSameCell(each, cell))
  if (pinnedCell !== undefined) {
    const { pinnedFile: source, timerMovedValues } = input
    const comparison: Comparison = { code: 'E-COUNTS', source, cell, timerMovedValues }
    return divergenceFailure(comparison, pinnedCell.counts, counts)
  }
  return {
    code: 'E-COUNTS',
    where: describeCell(cell),
    message: `${input.pinnedFile} pins no count for this gate cell`,
    expected: 'a pinned count for every gate cell; pin the missing cells with --rewrite-counts',
    actual: 'no pinned count',
  }
}

export function judgeGateCounts(
  input: GateJudgement,
): { failure: Failure } | { measured: PinnedCell[] } {
  const { golden, read } = input
  const cells = gateCells(golden)
  const pacing = pacingFailure(cells, read, input.timerMovedValues)
  if (pacing !== null) return { failure: pacing }
  const measured: PinnedCell[] = []
  for (const cell of cells) {
    const counts = read(cell, 'drain') ?? read(cell, 'realtime')
    if (counts === null) continue
    const failure =
      goldenFailure(input, cell, counts) ??
      sideEffectsFailure(cell, counts) ??
      recomputesFailure(input, cell, counts) ??
      pinnedCellFailure(input, cell, counts)
    if (failure !== null) return { failure }
    measured.push({ ...cell, counts })
  }
  return { measured }
}

export function runCountGate(
  folder: TechnologyFolder,
  policy: GatePolicy,
  isRewrite: boolean,
): GateResult {
  const golden = readGolden()
  const stored = readPinnedCountsOf(folder)
  if (isFailure(stored) && !isRewrite) return { failure: stored }
  const existing = isFailure(stored) ? null : stored
  const isRecording = existing === null || isRewrite
  const cache = cacheDirOf(folder)
  const recorded = join(cache, 'gate')
  const reportFile = join(cache, 'playwright.json')
  rmSync(recorded, { recursive: true, force: true })
  rmSync(reportFile, { force: true })
  const run = runTool(binary('playwright'), ['test', ...gateSpecs, '--reporter=line,json'], {
    STATE_BENCH_TECH: folder.id,
    STATE_BENCH_COUNTS_OUT: recorded,
    STATE_BENCH_RECORD_COUNTS: isRecording ? '1' : '',
    STATE_BENCH_TIMER_MOVED_VALUES: JSON.stringify({ [folder.id]: policy.timerMovedValues }),
    PLAYWRIGHT_JSON_OUTPUT_FILE: reportFile,
  })
  const report = readReport(reportFile)
  const smoke = smokeFailureOf(report)
  if (smoke !== null) return { failure: smoke }

  const dir = join(recorded, folder.id)
  const judged = judgeGateCounts({
    ...policy,
    technology: folder.id,
    golden,
    pinned: isRecording ? null : existing,
    pinnedFile: displayPath(pinnedCountsPath(folder)),
    read: (cell, pace) => readRecorded(dir, cell, pace),
  })
  if ('failure' in judged) return judged
  const { measured } = judged
  const cells = gateCells(golden)
  const browser = browserFailureOf({ report, ...run, cells, measured })
  if (browser !== null) return { failure: browser }

  const pinned = buildPinnedCounts(folder.id, golden.scenario, measured)
  const file = pinnedCountsPath(folder)
  const text = serializePinnedCounts(pinned)
  const before = existsSync(file) ? readFileSync(file, 'utf8') : null
  const change: CountsChange =
    !isRecording || before === text ? 'unchanged' : before === null ? 'written' : 'rewritten'
  return { pinned, change, file, text }
}

export function writeMeasuredCounts(counts: MeasuredCounts) {
  if (counts.change !== 'unchanged') writeFileSync(counts.file, counts.text)
}
