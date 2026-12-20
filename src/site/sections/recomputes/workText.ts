import { recomputeTotalsOf } from '../../../analysis/workPerEvent.ts'
import { derivedNames } from '../../../core/types.ts'
import type { DerivedName } from '../../../core/types.ts'
import type { ActualVsReference, RunSummary } from '../../../results/passTypes.ts'
import { fixedNumber } from '../../format/alignedFormat.ts'
import type { RatioFormat } from '../../format/numberText.ts'
import { countText } from '../../format/numberText.ts'
import { countsOverReferenceText } from '../../format/referenceChange.ts'
import type { ScaleColumns, ScaleRun } from '../blocks/scaleDetails.ts'
import { isLostRun, runsOf, summariesOf } from '../blocks/scaleDetails.ts'
import { derivedLabels } from '../blocks/blockText.ts'

const perEventDigits = 2

const mostPerEventDigits = 4

export const smallChangeBelow = 0.01

export const steadySpreadBelow = 1.1

function roundsToZero(value: number, digits: number) {
  return Math.round(Math.abs(value) * 10 ** digits) === 0
}

export function extraPerEventText(extra: number | null) {
  if (extra === null) return '—'
  if (extra === 0) return '0'
  let digits = perEventDigits
  while (digits < mostPerEventDigits && roundsToZero(extra, digits)) digits += 1
  return fixedNumber(extra, digits, { isSigned: true })
}

const equalMark = '='

export type ChangeTone = 'quiet' | 'fewer' | 'more'

type ChangeUnit = 'calls' | 'ratio'

export type ChangeMark = {
  text: string
  number: string
  spoken: string
  tone: ChangeTone
  isCalls: boolean
}

function isEqualCounts({ actual, reference }: ActualVsReference) {
  return actual === reference
}

function isSmallChange({ actual, reference }: ActualVsReference) {
  return reference > 0 && Math.abs(actual - reference) < smallChangeBelow * reference
}

function ratioOf({ actual, reference }: ActualVsReference) {
  return reference === 0 ? null : actual / reference
}

function toneOf({ actual, reference }: ActualVsReference): ChangeTone {
  if (actual === reference) return 'quiet'
  return actual < reference ? 'fewer' : 'more'
}

function signedCallsText(difference: number) {
  if (difference === 0) return '0'
  return difference > 0 ? `+${countText(difference)}` : `−${countText(-difference)}`
}

function callsNoun(count: number) {
  return count === 1 ? 'call' : 'calls'
}

function differenceSpoken(difference: number) {
  const count = Math.abs(difference)
  return `${countText(count)} ${callsNoun(count)} ${difference < 0 ? 'fewer' : 'more'} than the reference`
}

function plainMark(text: string, tone: ChangeTone): ChangeMark {
  return { text, number: text, spoken: text, tone, isCalls: false }
}

const equalChange: ChangeMark = {
  ...plainMark(equalMark, 'quiet'),
  spoken: 'equal to the reference',
}

function callsMark(difference: number, tone: ChangeTone): ChangeMark {
  const number = signedCallsText(difference)
  return {
    text: `${number} ${callsNoun(Math.abs(difference))}`,
    number,
    spoken: differenceSpoken(difference),
    tone,
    isCalls: true,
  }
}

function markOf(counts: ActualVsReference, unit: ChangeUnit, ratioText: RatioFormat): ChangeMark {
  if (isEqualCounts(counts)) return equalChange
  const tone = toneOf(counts)
  if (unit === 'calls') return callsMark(counts.actual - counts.reference, tone)
  const ratio = ratioOf(counts)
  return plainMark(ratio === null ? 'no reference' : ratioText(ratio), tone)
}

function isCallsRow(counts: readonly ActualVsReference[]) {
  const differing = counts.filter((entry) => !isEqualCounts(entry))
  return differing.length > 0 && differing.every(isSmallChange)
}

function readsAsNoChange(counts: ActualVsReference, ratioText: RatioFormat) {
  const ratio = ratioOf(counts)
  return ratio !== null && ratioText(ratio) === ratioText(1)
}

function unitOf(
  counts: ActualVsReference,
  isCallsInRow: boolean,
  ratioText: RatioFormat,
): ChangeUnit {
  return isCallsInRow || readsAsNoChange(counts, ratioText) ? 'calls' : 'ratio'
}

export type CountsOf = (summary: RunSummary) => ActualVsReference

export function pooledExtraPerBoardEvent(summaries: readonly RunSummary[], counts: CountsOf) {
  let extra = 0
  let boardEvents = 0
  for (const summary of summaries) {
    const { actual, reference } = counts(summary)
    extra += actual - reference
    boardEvents += summary.delivery.deliveredBoardEvents
  }
  return boardEvents === 0 ? null : extra / boardEvents
}

const totalCountsOf: CountsOf = (summary) => recomputeTotalsOf(summary)

function derivedCountsOf(name: DerivedName): CountsOf {
  return (summary) => summary.recomputes[name]
}

function hasSameCounts(left: ActualVsReference, right: ActualVsReference) {
  return left.actual === right.actual && left.reference === right.reference
}

export type WorkRow = {
  key: string
  label: string
  technology: string
  runs: readonly ScaleRun[]
  counts: CountsOf
  extra: number | null
}

function workRowOf(
  key: string,
  label: string,
  technology: string,
  runs: readonly ScaleRun[],
  counts: CountsOf,
): WorkRow {
  const summaries = summariesOf(runs).map(({ summary }) => summary)
  return {
    key,
    label,
    technology,
    runs,
    counts,
    extra: pooledExtraPerBoardEvent(summaries, counts),
  }
}

export function libraryWorkRows(
  shown: readonly ScaleColumns[],
  scales: readonly number[],
  technologies: readonly string[],
): WorkRow[] {
  return technologies.map((technology) =>
    workRowOf(technology, technology, technology, runsOf(shown, scales, technology), totalCountsOf),
  )
}

function valueWorkRows(technology: string, runs: readonly ScaleRun[]): WorkRow[] {
  return derivedNames.map((name) =>
    workRowOf(name, derivedLabels[name], technology, runs, derivedCountsOf(name)),
  )
}

export function largestExtraOf(
  measured: readonly ScaleColumns[],
  scales: readonly number[],
  technologies: readonly string[],
) {
  const rows = libraryWorkRows(measured, scales, technologies)
  return Math.max(0, ...rows.map(({ extra }) => extra ?? 0))
}

function barRunOf(runs: readonly ScaleRun[]) {
  return summariesOf(runs)[0] ?? null
}

export function barScaleOf(row: WorkRow) {
  return barRunOf(row.runs)?.scale ?? null
}

function perBoardEventOf(count: number, summary: RunSummary) {
  const boardEvents = summary.delivery.deliveredBoardEvents
  return boardEvents > 0 ? count / boardEvents : null
}

export type ValueBar = {
  actual: number
  reference: number
}

export function valueBarOf(row: WorkRow): ValueBar | null {
  const barRun = barRunOf(row.runs)
  if (barRun === null) return null
  const counts = row.counts(barRun.summary)
  const actual = perBoardEventOf(counts.actual, barRun.summary)
  const reference = perBoardEventOf(counts.reference, barRun.summary)
  return actual === null || reference === null ? null : { actual, reference }
}

function barSummariesOf(
  measured: readonly ScaleColumns[],
  scales: readonly number[],
  technologies: readonly string[],
) {
  return technologies.flatMap(
    (technology) => barRunOf(runsOf(measured, scales, technology))?.summary ?? [],
  )
}

export function largestBarOf(
  measured: readonly ScaleColumns[],
  scales: readonly number[],
  technologies: readonly string[],
) {
  const perEvent = barSummariesOf(measured, scales, technologies).flatMap((summary) =>
    derivedNames.flatMap((name) => {
      const { actual, reference } = summary.recomputes[name]
      return [actual, reference].flatMap((count) => perBoardEventOf(count, summary) ?? [])
    }),
  )
  return Math.max(0, ...perEvent)
}

export function lostScalesOf(row: WorkRow) {
  return summariesOf(row.runs).flatMap(({ scale, summary }) => (isLostRun(summary) ? [scale] : []))
}

export function isLostEverywhere(
  measured: readonly ScaleColumns[],
  scales: readonly number[],
  technologies: readonly string[],
) {
  const rows = libraryWorkRows(measured, scales, technologies).filter(
    (row) => summariesOf(row.runs).length > 0,
  )
  return (
    rows.length > 1 &&
    rows.every(({ runs }) => runs.every(({ summary }) => summary !== null && isLostRun(summary)))
  )
}

function hasEveryRun(row: WorkRow) {
  return row.runs.every(({ summary }) => summary !== null)
}

export function everyScaleText(row: WorkRow) {
  return hasEveryRun(row) ? 'at every scale' : 'in every run'
}

export function acrossScalesText(row: WorkRow) {
  return hasEveryRun(row) ? 'across scales' : 'across runs'
}

export type ScaleChange = {
  scale: number
  mark: ChangeMark | null
}

type RunChange = {
  scale: number
  counts: ActualVsReference
  mark: ChangeMark
}

export type ChangeSummary = {
  mark: ChangeMark | null
  isRange: boolean
  isEqual: boolean
  sameCounts: ActualVsReference | null
  changes: ScaleChange[]
}

function sameSignTone(changes: readonly RunChange[]): ChangeTone | null {
  const tones = new Set(changes.map(({ counts }) => toneOf(counts)))
  const [only] = tones
  return tones.size === 1 && only !== undefined && only !== 'quiet' ? only : null
}

function isSteady(low: number, high: number) {
  return low > 0 && high / low < steadySpreadBelow
}

function callsRangeOf(changes: readonly RunChange[]): ChangeMark | null {
  const tone = sameSignTone(changes)
  if (tone === null) return null
  const differences = changes.map(({ counts }) => counts.actual - counts.reference)
  const low = Math.min(...differences)
  const high = Math.max(...differences)
  const [near, far] = tone === 'fewer' ? [high, low] : [low, high]
  if (!isSteady(Math.abs(near), Math.abs(far))) return null
  const number = `${signedCallsText(near)} to ${signedCallsText(far)}`
  return {
    text: `${number} calls`,
    number,
    spoken: `${countText(Math.abs(near))} to ${differenceSpoken(far)}`,
    tone,
    isCalls: true,
  }
}

function ratioRangeOf(changes: readonly RunChange[], ratioText: RatioFormat): ChangeMark | null {
  const tone = sameSignTone(changes)
  if (tone === null) return null
  const ratios = changes.flatMap(({ counts }) => ratioOf(counts) ?? [])
  if (ratios.length !== changes.length) return null
  const low = Math.min(...ratios)
  const high = Math.max(...ratios)
  if (!isSteady(low, high)) return null
  const lowText = ratioText(low)
  const highText = ratioText(high)
  return { ...plainMark(`${lowText}–${highText}`, tone), spoken: `${lowText} to ${highText}` }
}

function rangeOf(changes: readonly RunChange[], ratioText: RatioFormat) {
  if (changes.every(({ mark }) => mark.isCalls)) return callsRangeOf(changes)
  if (changes.some(({ mark }) => mark.isCalls)) return null
  return ratioRangeOf(changes, ratioText)
}

export function changeSummaryOf(row: WorkRow, ratioText: RatioFormat): ChangeSummary {
  const runs = summariesOf(row.runs).map(({ scale, summary }) => ({
    scale,
    counts: row.counts(summary),
  }))
  const isCallsInRow = isCallsRow(runs.map((run) => run.counts))
  const present: RunChange[] = runs.map((run) => ({
    ...run,
    mark: markOf(run.counts, unitOf(run.counts, isCallsInRow, ratioText), ratioText),
  }))
  const changes = row.runs.map(({ scale }) => ({
    scale,
    mark: present.find((change) => change.scale === scale)?.mark ?? null,
  }))
  const [first] = present
  if (first === undefined) {
    return { mark: null, isRange: false, isEqual: false, sameCounts: null, changes }
  }
  if (present.every(({ mark }) => mark.text === first.mark.text)) {
    const isSame = present.every((change) => hasSameCounts(change.counts, first.counts))
    return {
      mark: first.mark,
      isRange: false,
      isEqual: isEqualCounts(first.counts),
      sameCounts: isSame ? first.counts : null,
      changes,
    }
  }
  const range = rangeOf(present, ratioText)
  return { mark: range, isRange: range !== null, isEqual: false, sameCounts: null, changes }
}

function byMostExtra(first: WorkRow, second: WorkRow) {
  if (first.extra === second.extra) return 0
  if (first.extra === null) return 1
  if (second.extra === null) return -1
  return second.extra - first.extra
}

export type DerivedValue = {
  row: WorkRow
  change: ChangeSummary
}

export type DerivedValues = {
  differing: DerivedValue[]
  matching: WorkRow[]
}

export function derivedValuesOf(row: WorkRow, ratioText: RatioFormat): DerivedValues {
  const values = valueWorkRows(row.technology, row.runs).map((value) => ({
    row: value,
    change: changeSummaryOf(value, ratioText),
  }))
  return {
    differing: values
      .filter(({ change }) => !change.isEqual)
      .toSorted((first, second) => byMostExtra(first.row, second.row)),
    matching: values.filter(({ change }) => change.isEqual).map((value) => value.row),
  }
}

export type ValueColumns = {
  countsCh: number
  changeCh: number
  extraCh: number
}

function longestTextOf(texts: readonly string[]) {
  return Math.max(0, ...texts.map((text) => text.length))
}

export function valueColumnsOf(
  measured: readonly ScaleColumns[],
  scales: readonly number[],
  technologies: readonly string[],
  ratioText: RatioFormat,
): ValueColumns {
  const rows = libraryWorkRows(measured, scales, technologies)
  const values = rows.flatMap((row) => valueWorkRows(row.technology, row.runs))
  const printedOnce = values.flatMap((value) => {
    const change = changeSummaryOf(value, ratioText)
    return change.mark === null || change.isEqual ? [] : [change]
  })
  return {
    countsCh: longestTextOf(
      printedOnce.flatMap(({ sameCounts }) =>
        sameCounts === null ? [] : [countsOverReferenceText(sameCounts)],
      ),
    ),
    changeCh: longestTextOf(printedOnce.flatMap(({ mark }) => (mark === null ? [] : [mark.text]))),
    extraCh: longestTextOf([...rows, ...values].map(({ extra }) => extraPerEventText(extra))),
  }
}
