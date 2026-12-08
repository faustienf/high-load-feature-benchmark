import { itemAt } from '../core/itemAt.ts'
import { recordFromKeys } from '../core/recordFromKeys.ts'
import { wholeSecondsOf } from '../core/scenario.ts'
import type {
  PassScenario,
  ResultsByScale,
  RunSample,
  RunSummary,
  ScaleCell,
} from '../results/passTypes.ts'
import type { CellIssues, CellStats } from './cellStats.ts'
import { cellIssues, summarizeCell } from './cellStats.ts'
import { pickDetailsRun } from './detailsRun.ts'
import type { TechnologyOrder } from './scales.ts'
import { cellAt, scalesOf } from './scales.ts'
import type { FactorRule, ScoringRules } from './scoringRules.ts'
import { limitScaleAt, ruleOf } from './scoringRules.ts'
import type { FactorScale, ScoreFactor } from './severity.ts'
import { maxSeverity, scoreFactors, severityOf } from './severity.ts'
import { recomputeTotalsOf } from './workPerEvent.ts'

export const blockSeconds = 3

export const fullDeliveryPercent = 100

export const minTechnologiesForRatio = 2

export type CellState = 'measured' | 'hidden' | 'timedOut'

export type Baseline =
  { kind: 'fastest'; technology: string; value: number } | { kind: 'reference'; value: number }

export type Judgement = {
  baseline: Baseline | null
  judgedValue: number
  scale: FactorScale
  severity: number
}

export type Reading = {
  value: number
  baseline: Baseline | null
  judgements: readonly Judgement[]
  counted: Judgement | null
  severity: number | null
}

export type Readings = Readonly<Record<ScoreFactor, Reading | null>>

export type ScoreBlock = {
  startSecond: number
  endSecond: number
  severity: number | null
  decidingFactor: ScoreFactor | null
  loadPercent: number | null
  readings: Readings
}

export type ScoreCell = {
  scale: number
  state: CellState
  stats: CellStats | null
  issues: CellIssues
  blocks: ScoreBlock[]
}

export type Score = {
  value: number
  scoredScaleCount: number
  scaleCount: number
}

export type ScoreRow = {
  technology: string
  score: Score | null
  cells: Array<ScoreCell | null>
}

export type BlockSchedule = {
  scheduleSeconds: number
  blockCount: number
}

export type Scoreboard = BlockSchedule & {
  scales: number[]
  rows: ScoreRow[]
}

export type ScoredScenario = Pick<PassScenario, 'durationMs' | 'cpuSlowdown'>

type BlockFactor = Extract<ScoreFactor, 'load' | 'uiLatency'>

type CellFactor = Exclude<ScoreFactor, BlockFactor>

type FactorValues<Factor extends ScoreFactor> = Readonly<Record<Factor, number | null>>

type CellSource = {
  technology: string
  scale: number
  state: CellState
  stats: CellStats | null
  issues: CellIssues
  cellValues: FactorValues<CellFactor>
  reference: Baseline | null
  blockValues: Array<FactorValues<BlockFactor>>
}

type Column = { scale: number; sources: CellSource[] }

type PeerValue = { technology: string; value: number }

export type ReadingInput = {
  value: number | null
  peer: Baseline | null
  reference: Baseline | null
}

type JudgedSource = CellSource & {
  cellInputs: Readonly<Record<CellFactor, ReadingInput>>
  blockInputs: Array<Readonly<Record<BlockFactor, ReadingInput>>>
}

type RowContext<Factor extends ScoreFactor> = BlockSchedule & {
  scales: readonly number[]
  enabledFactors: readonly ScoreFactor[]
  cpuSlowdown: number
  rules: ScoringRules<Factor>
}

export const blockFactors: readonly BlockFactor[] = ['load', 'uiLatency']

export function isBlockFactor(factor: ScoreFactor): factor is BlockFactor {
  return blockFactors.some((blockFactor) => blockFactor === factor)
}

const cellFactors: readonly CellFactor[] = scoreFactors.filter(
  (factor): factor is CellFactor => !isBlockFactor(factor),
)

type ScoreTally = { seconds: number; weightedSeverity: number; scoredScaleCount: number }

export function blockScheduleOf(durationMs: number): BlockSchedule {
  const scheduleSeconds = wholeSecondsOf(durationMs)
  return { scheduleSeconds, blockCount: Math.ceil(scheduleSeconds / blockSeconds) }
}

function splitIntoBlocks(samples: readonly RunSample[], blockCount: number): RunSample[][] {
  return Array.from({ length: blockCount }, (_, index) =>
    samples.slice(index * blockSeconds, (index + 1) * blockSeconds),
  )
}

function meanLoadOf(block: readonly RunSample[]) {
  if (block.length === 0) return null
  let loadSum = 0
  for (const sample of block) loadSum += sample.loadPercent
  return loadSum / block.length
}

function worstLatencyOf(block: readonly RunSample[]) {
  const latencies = block.flatMap(({ uiLatencyMs }) => (uiLatencyMs === null ? [] : [uiLatencyMs]))
  return latencies.length === 0 ? null : Math.max(...latencies)
}

function measureBlock(block: readonly RunSample[]): FactorValues<BlockFactor> {
  return { load: meanLoadOf(block), uiLatency: worstLatencyOf(block) }
}

function stateOf(cell: ScaleCell, stats: CellStats | null): CellState | null {
  if (stats !== null) return 'measured'
  if (cell.runs.length > 0) return 'hidden'
  return cell.failedRuns > 0 ? 'timedOut' : null
}

function recomputeTotalsAt(summary: RunSummary | null) {
  if (summary === null) return null
  const totals = recomputeTotalsOf(summary)
  return totals.ratio === null ? null : totals
}

export function lostEventsPercentOf(stats: CellStats | null) {
  return stats === null ? null : fullDeliveryPercent - stats.deliveredPercent.median
}

function cellValuesOf(stats: CellStats | null, summary: RunSummary | null) {
  const recomputes = recomputeTotalsAt(summary)
  const cellValues: FactorValues<CellFactor> = {
    eventTime: stats?.boardEventTimeMs?.median ?? null,
    mountTime: stats?.mountTimeMs?.median ?? null,
    filterSort: stats?.filterSortEventTimeMs?.median ?? null,
    recomputes: recomputes?.actual ?? null,
    lostEvents: lostEventsPercentOf(stats),
  }
  const reference: Baseline | null =
    recomputes === null ? null : { kind: 'reference', value: recomputes.reference }
  return { cellValues, reference }
}

function sourceOf(
  cell: ScaleCell,
  technology: string,
  scale: number,
  schedule: BlockSchedule,
): CellSource | null {
  const stats = summarizeCell(cell)
  const state = stateOf(cell, stats)
  if (state === null) return null
  const details = stats === null ? null : (pickDetailsRun(cell)?.details ?? null)
  const scheduledSamples = details?.samples.slice(0, schedule.scheduleSeconds) ?? []
  return {
    technology,
    scale,
    state,
    stats,
    issues: cellIssues(cell),
    ...cellValuesOf(stats, details?.summary ?? null),
    blockValues: splitIntoBlocks(scheduledSamples, schedule.blockCount).map(measureBlock),
  }
}

function columnAt(
  results: ResultsByScale,
  scale: number,
  technologies: TechnologyOrder,
  schedule: BlockSchedule,
): Column {
  const sources = technologies.flatMap((technology) => {
    const cell = cellAt(results, scale, technology)
    const source = cell === null ? null : sourceOf(cell, technology, scale, schedule)
    return source === null ? [] : [source]
  })
  return { scale, sources }
}

function fastestOf(candidates: readonly PeerValue[]): Baseline | null {
  if (candidates.length < minTechnologiesForRatio) return null
  let fastest: Baseline | null = null
  for (const candidate of candidates) {
    const isFaster = fastest === null || candidate.value < fastest.value
    if (candidate.value > 0 && isFaster) fastest = { kind: 'fastest', ...candidate }
  }
  return fastest
}

function peerOf<Factor extends ScoreFactor>(
  sources: readonly CellSource[],
  valuesOf: (source: CellSource) => FactorValues<Factor>,
  factor: Factor,
): Baseline | null {
  return fastestOf(
    sources.flatMap((source) => {
      const value = valuesOf(source)[factor]
      return value === null ? [] : [{ technology: source.technology, value }]
    }),
  )
}

function peersOf<Factor extends ScoreFactor>(
  factors: readonly Factor[],
  sources: readonly CellSource[],
  valuesOf: (source: CellSource) => FactorValues<Factor>,
) {
  return recordFromKeys(factors, (factor) => peerOf(sources, valuesOf, factor))
}

function inputsOf<Factor extends ScoreFactor>(
  factors: readonly Factor[],
  values: FactorValues<Factor>,
  peers: Readonly<Record<Factor, Baseline | null>>,
  reference: Baseline | null,
): Record<Factor, ReadingInput> {
  return recordFromKeys(factors, (factor) => ({
    value: values[factor],
    peer: peers[factor],
    reference,
  }))
}

function judgeColumn({ sources }: Column, schedule: BlockSchedule): JudgedSource[] {
  const cellPeers = peersOf(cellFactors, sources, (source) => source.cellValues)
  const blockPeers = Array.from({ length: schedule.blockCount }, (_, blockIndex) =>
    peersOf(blockFactors, sources, (source) => itemAt(source.blockValues, blockIndex)),
  )
  return sources.map((source) => ({
    ...source,
    cellInputs: inputsOf(cellFactors, source.cellValues, cellPeers, source.reference),
    blockInputs: source.blockValues.map((values, blockIndex) =>
      inputsOf(blockFactors, values, itemAt(blockPeers, blockIndex), null),
    ),
  }))
}

function limitJudgement(value: number, scale: FactorScale): Judgement {
  return { baseline: null, judgedValue: value, scale, severity: severityOf(value, scale) }
}

function ratioJudgements(value: number, baseline: Baseline | null, scale: FactorScale) {
  if (baseline === null) return []
  const judgedValue = value / baseline.value
  return [{ baseline, judgedValue, scale, severity: severityOf(judgedValue, scale) }]
}

function judgementsOf(rule: FactorRule, value: number, input: ReadingInput, cpuSlowdown: number) {
  switch (rule.comparison) {
    case 'fastest':
      return ratioJudgements(value, input.peer, rule.scale)
    case 'reference':
      return ratioJudgements(value, input.reference, rule.scale)
    case 'limit':
      return [limitJudgement(value, limitScaleAt(rule, cpuSlowdown))]
    case 'lowerOfLimitAndBest':
      return [
        limitJudgement(value, limitScaleAt(rule, cpuSlowdown)),
        ...ratioJudgements(value, input.peer, rule.versusBest),
      ]
  }
}

function baselineOf(rule: FactorRule, input: ReadingInput) {
  if (rule.comparison === 'reference') return input.reference
  return rule.comparison === 'limit' ? null : input.peer
}

function lowestOf(judgements: readonly Judgement[]) {
  let lowest: Judgement | null = null
  for (const judgement of judgements) {
    if (lowest === null || judgement.severity < lowest.severity) lowest = judgement
  }
  return lowest
}

export function judgeReading(
  rule: FactorRule | null,
  input: ReadingInput,
  cpuSlowdown: number,
): Reading | null {
  if (rule === null || input.value === null) return null
  const judgements = judgementsOf(rule, input.value, input, cpuSlowdown)
  const counted = lowestOf(judgements)
  return {
    value: input.value,
    baseline: baselineOf(rule, input),
    judgements,
    counted,
    severity: counted?.severity ?? null,
  }
}

function readingsOf<Factor extends ScoreFactor>(
  inputs: Readonly<Record<ScoreFactor, ReadingInput>>,
  context: RowContext<Factor>,
): Readings {
  return recordFromKeys(scoreFactors, (factor) =>
    judgeReading(ruleOf(context.rules, factor), inputs[factor], context.cpuSlowdown),
  )
}

function worstEnabled(readings: Readings, enabled: readonly ScoreFactor[]) {
  let worst: { factor: ScoreFactor; severity: number } | null = null
  for (const factor of enabled) {
    const severity = readings[factor]?.severity ?? null
    if (severity !== null && (worst === null || severity > worst.severity)) {
      worst = { factor, severity }
    }
  }
  return worst
}

function blocksOf<Factor extends ScoreFactor>(
  source: JudgedSource,
  context: RowContext<Factor>,
): ScoreBlock[] {
  const enabled = context.rules.factors.filter((factor) => context.enabledFactors.includes(factor))
  const isTimedOutAndJudged = source.state === 'timedOut' && enabled.length > 0
  return source.blockInputs.map((blockInputs, blockIndex) => {
    const readings = readingsOf({ ...source.cellInputs, ...blockInputs }, context)
    const worst = worstEnabled(readings, enabled)
    const startSecond = blockIndex * blockSeconds
    return {
      startSecond,
      endSecond: Math.min(startSecond + blockSeconds, context.scheduleSeconds),
      severity: isTimedOutAndJudged ? maxSeverity : (worst?.severity ?? null),
      decidingFactor: worst?.factor ?? null,
      loadPercent: enabled.some((factor) => factor === 'load')
        ? (readings.load?.value ?? null)
        : null,
      readings,
    }
  })
}

function tallyCell(tally: ScoreTally, cell: ScoreCell | null): ScoreTally {
  let { seconds, weightedSeverity } = tally
  let isScored = false
  for (const block of cell?.blocks ?? []) {
    if (block.severity === null) continue
    const blockLength = block.endSecond - block.startSecond
    seconds += blockLength
    weightedSeverity += block.severity * blockLength
    isScored = true
  }
  const scoredScaleCount = tally.scoredScaleCount + (isScored ? 1 : 0)
  return { seconds, weightedSeverity, scoredScaleCount }
}

function scoreOf(cells: ReadonlyArray<ScoreCell | null>, scaleCount: number): Score | null {
  const emptyTally: ScoreTally = { seconds: 0, weightedSeverity: 0, scoredScaleCount: 0 }
  const { seconds, weightedSeverity, scoredScaleCount } = cells.reduce(tallyCell, emptyTally)
  if (seconds === 0) return null
  return { value: weightedSeverity / seconds, scoredScaleCount, scaleCount }
}

export function formatScore(score: Score) {
  return score.value.toFixed(1)
}

export function scaleCoverageNote({ scoredScaleCount, scaleCount }: Score) {
  return scoredScaleCount < scaleCount ? `${scoredScaleCount} of ${scaleCount} scales` : null
}

function scoreCellOf<Factor extends ScoreFactor>(
  source: JudgedSource | undefined,
  context: RowContext<Factor>,
): ScoreCell | null {
  if (source === undefined) return null
  const { scale, state, stats, issues } = source
  return { scale, state, stats, issues, blocks: blocksOf(source, context) }
}

function rowOf<Factor extends ScoreFactor>(
  technology: string,
  judgedSources: readonly JudgedSource[],
  context: RowContext<Factor>,
): ScoreRow | null {
  const own = judgedSources.filter((source) => source.technology === technology)
  if (own.length === 0) return null
  const cells = context.scales.map((scale) =>
    scoreCellOf(
      own.find((source) => source.scale === scale),
      context,
    ),
  )
  return { technology, score: scoreOf(cells, context.scales.length), cells }
}

export function buildScoreboard<Factor extends ScoreFactor>(
  results: ResultsByScale,
  scenario: ScoredScenario,
  enabledFactors: readonly ScoreFactor[],
  technologies: TechnologyOrder,
  rules: ScoringRules<Factor>,
): Scoreboard {
  const schedule = blockScheduleOf(scenario.durationMs)
  const columns = scalesOf(results)
    .map((scale) => columnAt(results, scale, technologies, schedule))
    .filter((column) => column.sources.length > 0)
  const scales = columns.map((column) => column.scale)
  const judgedSources = columns.flatMap((column) => judgeColumn(column, schedule))
  const context: RowContext<Factor> = {
    ...schedule,
    scales,
    enabledFactors,
    cpuSlowdown: scenario.cpuSlowdown,
    rules,
  }
  const rows = technologies.flatMap((technology) => rowOf(technology, judgedSources, context) ?? [])
  return { ...schedule, scales, rows }
}
