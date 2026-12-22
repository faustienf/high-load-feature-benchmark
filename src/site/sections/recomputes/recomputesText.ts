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

function perEventDigitsOf(extra: number) {
  let digits = perEventDigits
  while (digits < mostPerEventDigits && roundsToZero(extra, digits)) digits += 1
  return digits
}

export function extraPerEventText(extra: number | null) {
  if (extra === null) return '–'
  if (extra === 0) return '0'
  return fixedNumber(extra, perEventDigitsOf(extra), { isSigned: true })
}

export function largestExtraText(largest: number) {
  return fixedNumber(largest, perEventDigitsOf(largest))
}

const equalMark = '='

export type ChangeTone = 'equal' | 'fewer' | 'more'

type ChangeUnit = 'count' | 'ratio'

export type ChangeMark = {
  text: string
  number: string
  spoken: string
  tone: ChangeTone
  isCount: boolean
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
  if (actual === reference) return 'equal'
  return actual < reference ? 'fewer' : 'more'
}

function signedRecomputesText(difference: number) {
  if (difference === 0) return '0'
  return difference > 0 ? `+${countText(difference)}` : `−${countText(-difference)}`
}

function recomputesNoun(count: number) {
  return count === 1 ? 'recompute' : 'recomputes'
}

function differenceSpoken(difference: number) {
  const count = Math.abs(difference)
  return `${countText(count)} ${recomputesNoun(count)} ${difference < 0 ? 'fewer' : 'more'} than the reference`
}

function plainMark(text: string, tone: ChangeTone): ChangeMark {
  return { text, number: text, spoken: text, tone, isCount: false }
}

const equalChange: ChangeMark = {
  ...plainMark(equalMark, 'equal'),
  spoken: 'equal to the reference',
}

function countMark(difference: number, tone: ChangeTone): ChangeMark {
  const number = signedRecomputesText(difference)
  return {
    text: `${number} ${recomputesNoun(Math.abs(difference))}`,
    number,
    spoken: differenceSpoken(difference),
    tone,
    isCount: true,
  }
}

function markOf(counts: ActualVsReference, unit: ChangeUnit, ratioText: RatioFormat): ChangeMark {
  if (isEqualCounts(counts)) return equalChange
  const tone = toneOf(counts)
  if (unit === 'count') return countMark(counts.actual - counts.reference, tone)
  const ratio = ratioOf(counts)
  return plainMark(ratio === null ? 'no reference' : ratioText(ratio), tone)
}

function isCountRow(counts: readonly ActualVsReference[]) {
  const differing = counts.filter((entry) => !isEqualCounts(entry))
  return differing.length > 0 && differing.every(isSmallChange)
}

function readsAsNoChange(counts: ActualVsReference, ratioText: RatioFormat) {
  const ratio = ratioOf(counts)
  return ratio !== null && ratioText(ratio) === ratioText(1)
}

function unitOf(
  counts: ActualVsReference,
  isCountInRow: boolean,
  ratioText: RatioFormat,
): ChangeUnit {
  return isCountInRow || readsAsNoChange(counts, ratioText) ? 'count' : 'ratio'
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

export type RecomputeRow = {
  key: string
  label: string
  technology: string
  runs: readonly ScaleRun[]
  counts: CountsOf
  extra: number | null
}

function recomputeRowOf(
  key: string,
  label: string,
  technology: string,
  runs: readonly ScaleRun[],
  counts: CountsOf,
): RecomputeRow {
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

export function libraryRecomputeRows(
  shown: readonly ScaleColumns[],
  scales: readonly number[],
  technologies: readonly string[],
): RecomputeRow[] {
  return technologies.map((technology) =>
    recomputeRowOf(
      technology,
      technology,
      technology,
      runsOf(shown, scales, technology),
      totalCountsOf,
    ),
  )
}

function valueRecomputeRows(technology: string, runs: readonly ScaleRun[]): RecomputeRow[] {
  return derivedNames.map((name) =>
    recomputeRowOf(name, derivedLabels[name], technology, runs, derivedCountsOf(name)),
  )
}

export function largestExtraOf(
  measured: readonly ScaleColumns[],
  scales: readonly number[],
  technologies: readonly string[],
) {
  const rows = libraryRecomputeRows(measured, scales, technologies)
  return Math.max(0, ...rows.map(({ extra }) => extra ?? 0))
}

function barRunOf(runs: readonly ScaleRun[]) {
  return summariesOf(runs)[0] ?? null
}

export function barScaleOf(row: RecomputeRow) {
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

export function valueBarOf(row: RecomputeRow): ValueBar | null {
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

export function lostScalesOf(row: RecomputeRow) {
  return summariesOf(row.runs).flatMap(({ scale, summary }) => (isLostRun(summary) ? [scale] : []))
}

export function isLostEverywhere(
  measured: readonly ScaleColumns[],
  scales: readonly number[],
  technologies: readonly string[],
) {
  const rows = libraryRecomputeRows(measured, scales, technologies).filter(
    (row) => summariesOf(row.runs).length > 0,
  )
  return (
    rows.length > 1 &&
    rows.every(({ runs }) => runs.every(({ summary }) => summary !== null && isLostRun(summary)))
  )
}

function hasEveryRun(row: RecomputeRow) {
  return row.runs.every(({ summary }) => summary !== null)
}

export function everyScaleText(row: RecomputeRow) {
  return hasEveryRun(row) ? 'at every scale' : 'in every run'
}

export function acrossScalesText(row: RecomputeRow) {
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
  return tones.size === 1 && only !== undefined && only !== 'equal' ? only : null
}

function isSteady(low: number, high: number) {
  return low > 0 && high / low < steadySpreadBelow
}

function countRangeOf(changes: readonly RunChange[]): ChangeMark | null {
  const tone = sameSignTone(changes)
  if (tone === null) return null
  const differences = changes.map(({ counts }) => counts.actual - counts.reference)
  const low = Math.min(...differences)
  const high = Math.max(...differences)
  const [near, far] = tone === 'fewer' ? [high, low] : [low, high]
  if (!isSteady(Math.abs(near), Math.abs(far))) return null
  const number = `${signedRecomputesText(near)} to ${signedRecomputesText(far)}`
  return {
    text: `${number} recomputes`,
    number,
    spoken: `${countText(Math.abs(near))} to ${differenceSpoken(far)}`,
    tone,
    isCount: true,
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
  if (changes.every(({ mark }) => mark.isCount)) return countRangeOf(changes)
  if (changes.some(({ mark }) => mark.isCount)) return null
  return ratioRangeOf(changes, ratioText)
}

export function changeSummaryOf(row: RecomputeRow, ratioText: RatioFormat): ChangeSummary {
  const runs = summariesOf(row.runs).map(({ scale, summary }) => ({
    scale,
    counts: row.counts(summary),
  }))
  const isCountInRow = isCountRow(runs.map((run) => run.counts))
  const present: RunChange[] = runs.map((run) => ({
    ...run,
    mark: markOf(run.counts, unitOf(run.counts, isCountInRow, ratioText), ratioText),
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

function byMostExtra(first: RecomputeRow, second: RecomputeRow) {
  if (first.extra === second.extra) return 0
  if (first.extra === null) return 1
  if (second.extra === null) return -1
  return second.extra - first.extra
}

export type DerivedValue = {
  row: RecomputeRow
  change: ChangeSummary
}

export type DerivedValues = {
  differing: DerivedValue[]
  matching: RecomputeRow[]
}

export function derivedValuesOf(row: RecomputeRow, ratioText: RatioFormat): DerivedValues {
  const values = valueRecomputeRows(row.technology, row.runs).map((value) => ({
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
  const rows = libraryRecomputeRows(measured, scales, technologies)
  const values = rows.flatMap((row) => valueRecomputeRows(row.technology, row.runs))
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
