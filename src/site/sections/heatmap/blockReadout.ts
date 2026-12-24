import type { CellIssues } from '../../../analysis/cellStats.ts'
import { formatValue } from '../../../analysis/formatValue.ts'
import type { ValueUnit } from '../../../analysis/formatValue.ts'
import type {
  Baseline,
  Judgement,
  Reading,
  ScoreBlock,
  ScoreCell,
} from '../../../analysis/scoreboard.ts'
import { isBlockFactor } from '../../../analysis/scoreboard.ts'
import type { CurrentFactor } from '../../../analysis/scoringRules.ts'
import { shownFactors } from '../../data/factorOrder.ts'
import type { FactorScale } from '../../../analysis/severity.ts'
import { maxSeverity, severityOf } from '../../../analysis/severity.ts'
import { itemAt } from '../../../core/itemAt.ts'
import { formatFixed } from '../../format/alignedFormat.ts'
import { capitalized } from '../../format/caseText.ts'
import type { AmountFormat } from './factorAmounts.ts'
import {
  amountFormatter,
  firstExtraDigits,
  printedNumber,
  printsApart,
  ratioDecimalsAt,
  ratioText,
  termFormatter,
} from './factorAmounts.ts'
import {
  comparesWithFastest,
  factorValueUnits,
  isJudgedTwice,
  isLimit,
  limitLabelOf,
} from './factorScales.ts'
import { factorLabels, factorList } from './factorText.ts'
import { lostText } from '../../format/numberText.ts'
import { exactSeverity, severityText } from '../../format/severityText.ts'
import { lostShareOf } from './lostShare.ts'

export type JudgementPart = {
  label: string
  severity: number | null
  isCounted: boolean
}

export type FactorLine = {
  factor: CurrentFactor
  label: string
  value: string
  severity: number | null
  isDeciding: boolean
  parts: JudgementPart[]
}

export type FactorWorking = {
  factor: CurrentFactor
  label: string
  steps: string[]
}

export type BlockReadout = {
  title: string
  lines: FactorLine[]
  verdict: string
  notes: string[]
  working: FactorWorking[]
  blockFormula: string | null
  ariaLabel: string
}

export type ReadoutContext = {
  enabledFactors: readonly CurrentFactor[]
  cpuSlowdown: number
  labelOf: (technology: string) => string
  isShown: (technology: string) => boolean
}

export type BlockSubject = {
  technology: string
  scale: number
  cell: ScoreCell | null
  blockIndex: number
}

function comparedText({ counted }: Reading) {
  if (counted === null) return 'alone'
  return counted.judgedValue <= 1 ? 'fastest' : ratioText(counted.judgedValue)
}

function valueText(factor: CurrentFactor, reading: Reading) {
  if (factor === 'lostEvents') return lostText(reading.value)
  const amount = formatValue(reading.value, factorValueUnits[factor])
  return comparesWithFastest(factor) ? `${amount} · ${comparedText(reading)}` : amount
}

type Interpolation = {
  above: number
  floor: number
  ceiling: number
}

function interpolationOf({ anchors }: FactorScale, value: number): Interpolation | null {
  const above = anchors.findIndex((anchor) => anchor > value)
  if (above <= 0) return null
  return { above, floor: itemAt(anchors, above - 1), ceiling: itemAt(anchors, above) }
}

function edgeAnchorOf({ anchors }: FactorScale, value: number) {
  return anchors[0] > value ? anchors[0] : itemAt(anchors, anchors.length - 1)
}

type Terms = {
  value: number
  floor: number
  ceiling: number
}

function severityFromTerms(scale: FactorScale, above: number, { value, floor, ceiling }: Terms) {
  const share =
    scale.interpolation === 'logarithmic'
      ? Math.log(value / floor) / Math.log(ceiling / floor)
      : (value - floor) / (ceiling - floor)
  return above - 1 + share
}

function limitHolds(value: number, scale: FactorScale, format: AmountFormat) {
  const span = interpolationOf(scale, value)
  if (span === null) {
    const anchor = edgeAnchorOf(scale, value)
    return value === anchor || format(value) !== format(anchor)
  }
  const terms = [value, span.floor, span.ceiling]
  if (!printsApart(terms, format)) return false
  const printed: Terms = {
    value: printedNumber(format(value)),
    floor: printedNumber(format(span.floor)),
    ceiling: printedNumber(format(span.ceiling)),
  }
  const shown = exactSeverity(severityFromTerms(scale, span.above, printed))
  return shown === exactSeverity(severityOf(value, scale))
}

function severityFormatAt(value: number, scale: FactorScale, unit: ValueUnit, extraDigits: number) {
  const span = interpolationOf(scale, value)
  return span === null
    ? amountFormatter(unit, [value, edgeAnchorOf(scale, value)], extraDigits)
    : termFormatter(unit, [value, span.floor, span.ceiling], extraDigits)
}

export function stepExtraDigits(value: number, scale: FactorScale, unit: ValueUnit) {
  return firstExtraDigits((extraDigits) =>
    limitHolds(value, scale, severityFormatAt(value, scale, unit, extraDigits)),
  )
}

function limitStep(value: number, scale: FactorScale, format: AmountFormat) {
  const span = interpolationOf(scale, value)
  if (span === null) {
    const anchor = edgeAnchorOf(scale, value)
    return anchor > value
      ? `${format(value)} is below ${format(anchor)}, so 0`
      : `${format(value)} reaches ${format(anchor)}, so ${maxSeverity}`
  }
  const { above, floor, ceiling } = span
  const result = exactSeverity(severityOf(value, scale))
  return scale.interpolation === 'logarithmic'
    ? `${above - 1} + ln(${format(value)} ÷ ${format(floor)}) ÷ ln(${format(ceiling)} ÷ ${format(floor)}) = ${result}`
    : `${above - 1} + (${format(value)} − ${format(floor)}) ÷ (${format(ceiling)} − ${format(floor)}) = ${result}`
}

export function severityStepFormat(value: number, scale: FactorScale, unit: ValueUnit) {
  return severityFormatAt(value, scale, unit, stepExtraDigits(value, scale, unit))
}

export function severityStep(
  value: number,
  scale: FactorScale,
  unit: ValueUnit,
  format: AmountFormat = severityStepFormat(value, scale, unit),
) {
  return limitStep(value, scale, format)
}

type PeerBaseline = Extract<Baseline, { kind: 'fastest' }>

type PeerJudgement = Judgement & { baseline: PeerBaseline }

function peerName(baseline: PeerBaseline, context: ReadoutContext) {
  const hidden = context.isShown(baseline.technology) ? '' : ', hidden'
  return `${context.labelOf(baseline.technology)}${hidden}`
}

function hasPeer(judgement: Judgement): judgement is PeerJudgement {
  return judgement.baseline?.kind === 'fastest'
}

function ratioDigitsOf({ judgedValue, scale }: Judgement) {
  return stepExtraDigits(judgedValue, scale, '×')
}

function divisionHolds(value: number, judgement: PeerJudgement, format: AmountFormat) {
  const halfLastDigit = 0.5 * 10 ** -ratioDecimalsAt(ratioDigitsOf(judgement))
  const printed = printedNumber(format(value)) / printedNumber(format(judgement.baseline.value))
  return Math.abs(printed - judgement.judgedValue) <= halfLastDigit
}

function termsOf(value: number, judgement: Judgement) {
  if (hasPeer(judgement)) return [judgement.baseline.value]
  const span = interpolationOf(judgement.scale, value)
  return span === null ? [edgeAnchorOf(judgement.scale, value)] : [span.floor, span.ceiling]
}

export function workingFormatOf(
  factor: CurrentFactor,
  value: number,
  judgements: readonly Judgement[],
) {
  const unit = factorValueUnits[factor]
  const amounts = [value, ...judgements.flatMap((judgement) => termsOf(value, judgement))]
  const formatWith = (extraDigits: number) => termFormatter(unit, amounts, extraDigits)
  const holds = (format: AmountFormat) =>
    (value === 0 || printedNumber(format(value)) !== 0) &&
    judgements.every((judgement) =>
      hasPeer(judgement)
        ? divisionHolds(value, judgement, format)
        : limitHolds(value, judgement.scale, format),
    )
  return formatWith(firstExtraDigits((extraDigits) => holds(formatWith(extraDigits))))
}

function divisionStep(
  value: number,
  judgement: PeerJudgement,
  context: ReadoutContext,
  format: AmountFormat,
) {
  const ratio = ratioText(judgement.judgedValue, ratioDigitsOf(judgement))
  return `${format(value)} ÷ ${format(judgement.baseline.value)} (${peerName(judgement.baseline, context)}) = ${ratio}`
}

function aloneStep(factor: CurrentFactor, valueText: string) {
  const scope = isBlockFactor(factor) ? 'in this block' : 'at this scale'
  return `${valueText}, no other library ${scope} to compare with`
}

function judgementStep(value: number, judgement: Judgement, format: AmountFormat) {
  return hasPeer(judgement)
    ? severityStep(judgement.judgedValue, judgement.scale, '×')
    : limitStep(value, judgement.scale, format)
}

function judgementSteps(
  factor: CurrentFactor,
  value: number,
  judgement: Judgement,
  context: ReadoutContext,
) {
  const format = workingFormatOf(factor, value, [judgement])
  const first = hasPeer(judgement) ? divisionStep(value, judgement, context, format) : format(value)
  return [first, judgementStep(value, judgement, format)]
}

function limitLabel(factor: CurrentFactor, cpuSlowdown: number) {
  return capitalized(limitLabelOf(factor, cpuSlowdown))
}

function versusBestSteps(
  factor: CurrentFactor,
  value: number,
  judgement: Judgement | undefined,
  context: ReadoutContext,
  format: AmountFormat,
) {
  if (judgement === undefined || !hasPeer(judgement)) {
    return [`Vs best: ${aloneStep(factor, format(value))}`]
  }
  return [
    `Vs best: ${divisionStep(value, judgement, context, format)}`,
    judgementStep(value, judgement, format),
  ]
}

function countedStep(reading: Reading) {
  if (reading.counted === null || reading.judgements.length < 2) return []
  const severities = reading.judgements.map((judgement) => exactSeverity(judgement.severity))
  const counted = exactSeverity(reading.counted.severity)
  const name = isLimit(reading.counted) ? 'limit' : 'vs best'
  return [`min(${severities.join(', ')}) = ${counted}: ${name}`]
}

function twoWaySteps(factor: CurrentFactor, reading: Reading, context: ReadoutContext) {
  const { value, judgements } = reading
  const limit = judgements.find(isLimit)
  const versusBest = judgements.find((judgement) => !isLimit(judgement))
  const format = workingFormatOf(factor, value, judgements)
  const limitSteps =
    limit === undefined
      ? []
      : [`${limitLabel(factor, context.cpuSlowdown)}: ${limitStep(value, limit.scale, format)}`]
  return [
    format(value),
    ...limitSteps,
    ...versusBestSteps(factor, value, versusBest, context, format),
    ...countedStep(reading),
  ]
}

function workingOf(
  factor: CurrentFactor,
  reading: Reading,
  context: ReadoutContext,
): FactorWorking {
  const label = factorLabels[factor]
  if (isJudgedTwice(factor)) return { factor, label, steps: twoWaySteps(factor, reading, context) }
  const steps =
    reading.counted === null
      ? [aloneStep(factor, formatValue(reading.value, factorValueUnits[factor]))]
      : judgementSteps(factor, reading.value, reading.counted, context)
  return { factor, label, steps }
}

function enabledInOrder(enabled: readonly CurrentFactor[]) {
  return shownFactors.filter((factor) => enabled.includes(factor))
}

const shortRatioLimit = 10

function shortRatioText(ratio: number) {
  return formatFixed(ratio, '×', ratio < shortRatioLimit ? 1 : 0)
}

function partOf(judgement: Judgement, counted: Judgement | null): JudgementPart {
  return {
    label: isLimit(judgement) ? 'limit' : `${shortRatioText(judgement.judgedValue)} vs best`,
    severity: judgement.severity,
    isCounted: judgement === counted,
  }
}

const alonePart: JudgementPart = { label: 'vs best: alone', severity: null, isCounted: false }

function partsOf(factor: CurrentFactor, reading: Reading | null): JudgementPart[] {
  if (reading === null || !isJudgedTwice(factor)) return []
  const parts = reading.judgements.map((judgement) => partOf(judgement, reading.counted))
  return reading.judgements.some((judgement) => !isLimit(judgement)) ? parts : [...parts, alonePart]
}

const noReading = 'no reading'

function printsAsZero(severity: number) {
  return Number(severityText(severity)) === 0
}

export function decidesBlock(severity: number | null, block: ScoreBlock) {
  if (severity === null || block.severity === null || printsAsZero(block.severity)) return false
  return severityText(severity) === severityText(block.severity)
}

function lineOf(factor: CurrentFactor, block: ScoreBlock): FactorLine {
  const reading = block.readings[factor]
  const severity = reading?.severity ?? null
  return {
    factor,
    label: factorLabels[factor],
    value: reading === null ? noReading : valueText(factor, reading),
    severity,
    isDeciding: decidesBlock(severity, block),
    parts: partsOf(factor, reading),
  }
}

function runsText(count: number, attempts: number) {
  return count === attempts ? `All ${attempts} runs` : `${count} of ${attempts} runs`
}

function timedOutText({ failedRuns, attempts }: CellIssues) {
  return `${runsText(failedRuns, attempts)} timed out`
}

function hiddenText({ hiddenRuns, attempts }: CellIssues) {
  return `${runsText(hiddenRuns, attempts)} hidden, not counted`
}

function notesOf(cell: ScoreCell, factors: readonly CurrentFactor[]) {
  const notes: string[] = []
  const lost = lostShareOf(cell)
  const showsLostEvents = cell.state === 'measured' && factors.includes('lostEvents')
  if (lost !== null && !showsLostEvents) {
    notes.push(`${lostText(lost)} of events lost (median)`)
  }
  if (cell.state !== 'timedOut' && cell.issues.failedRuns > 0) notes.push(timedOutText(cell.issues))
  if (cell.state !== 'hidden' && cell.issues.hiddenRuns > 0) notes.push(hiddenText(cell.issues))
  return notes
}

function decidingText(lines: readonly FactorLine[]) {
  const deciding = lines.filter((line) => line.isDeciding).map((line) => line.factor)
  return deciding.length === 1 ? factorList(deciding) : `${deciding.length} factors`
}

function verdictOf(
  cell: ScoreCell,
  block: ScoreBlock,
  factorCount: number,
  lines: readonly FactorLine[],
) {
  if (factorCount === 0) return 'Turn on a factor to color blocks'
  if (cell.state === 'timedOut') return `${timedOutText(cell.issues)} → severity ${maxSeverity}`
  if (cell.state === 'hidden') return hiddenText(cell.issues)
  if (block.severity !== null) {
    const printed = severityText(block.severity)
    return printsAsZero(block.severity)
      ? `Block ${printed}, every factor is fine`
      : `Block ${printed}, set by ${decidingText(lines)}`
  }
  if (lines.some((line) => line.value !== noReading)) {
    return 'No other library to compare with'
  }
  return 'No readings for the factors that are on'
}

function blockFormulaOf(lines: readonly FactorLine[], block: ScoreBlock) {
  const severities = lines.flatMap((line) => (line.severity === null ? [] : [line.severity]))
  if (severities.length === 0 || block.severity === null) return null
  return `block = max(${severities.map(exactSeverity).join(', ')}) = ${exactSeverity(block.severity)}`
}

export function partSpokenText({ label, severity, isCounted }: JudgementPart) {
  if (severity === null) return label
  return `${label} severity ${severityText(severity)}${isCounted ? ', counted' : ''}`
}

function lineAriaText(line: FactorLine) {
  if (line.severity === null) return `${line.label} ${line.value}`
  const parts = line.parts.length === 0 ? '' : ` (${line.parts.map(partSpokenText).join('; ')})`
  return `${line.label} ${line.value}, severity ${severityText(line.severity)}${parts}`
}

function ariaLabelOf(parts: {
  title: string
  lines: readonly FactorLine[]
  verdict: string
  notes: readonly string[]
}) {
  return [parts.title, ...parts.lines.map(lineAriaText), parts.verdict, ...parts.notes].join('. ')
}

function emptyReadout(title: string): BlockReadout {
  const verdict = 'No runs at this scale'
  return {
    title,
    lines: [],
    verdict,
    notes: [],
    working: [],
    blockFormula: null,
    ariaLabel: `${title}. ${verdict}`,
  }
}

export function readBlock(subject: BlockSubject, context: ReadoutContext): BlockReadout {
  const { technology, scale, cell, blockIndex } = subject
  const scaleTitle = `${context.labelOf(technology)} · scale ${scale}`
  const block = cell?.blocks[blockIndex]
  if (cell === null || block === undefined) return emptyReadout(scaleTitle)
  const title = `${scaleTitle} · ${block.startSecond}–${block.endSecond} s`
  const factors = enabledInOrder(context.enabledFactors)
  const isMeasured = cell.state === 'measured'
  const lines = isMeasured ? factors.map((factor) => lineOf(factor, block)) : []
  const verdict = verdictOf(cell, block, factors.length, lines)
  const notes = notesOf(cell, factors)
  const working = isMeasured
    ? factors.flatMap((factor) => {
        const reading = block.readings[factor]
        return reading === null ? [] : [workingOf(factor, reading, context)]
      })
    : []
  return {
    title,
    lines,
    verdict,
    notes,
    working,
    blockFormula: isMeasured ? blockFormulaOf(lines, block) : null,
    ariaLabel: ariaLabelOf({ title, lines, verdict, notes }),
  }
}

function rowCountOf({ lines, notes }: BlockReadout) {
  const partRows = lines.filter((line) => line.parts.length > 0).length
  return lines.length + partRows + notes.length
}

export function readoutLineCount(readouts: readonly BlockReadout[]) {
  let most = 0
  for (const readout of readouts) most = Math.max(most, rowCountOf(readout))
  return most + 2
}
