import type { CellStats } from '../../../analysis/cellStats.ts'
import type { StatsByScale, TechnologyStatsRow } from '../../../analysis/statsByScale.ts'
import { getAppSize } from '../../../core/appLoad.ts'
import { fixedNumber, formatFixed } from '../../format/alignedFormat.ts'
import { listText } from '../../format/listText.ts'
import { countText } from '../../format/numberText.ts'
import type { NameOf } from './internalsText.ts'
import { noReadingText } from './internalsText.ts'

export const kibibytesPerMebibyte = 1024

const firstScale = 1

const firstSize = getAppSize(firstScale)

const secondSize = getAppSize(firstScale + 1)

export const scaleStepAdds = {
  components: secondSize.components - firstSize.components,
  values: secondSize.subscriptions - firstSize.subscriptions,
  features: secondSize.features - firstSize.features,
} as const

export const componentsPerScaleStepText = countText(scaleStepAdds.components)

const noFigureText = '–'

export type HeapReading = {
  scale: number
  megabytes: number
}

export type MemoryRow = {
  technology: string
  readings: readonly HeapReading[]
  megabytesPerStep: number | null
  kilobytesPerComponent: number | null
}

function heapMedianOf(stats: CellStats | null) {
  return stats?.mountHeapMb?.median ?? null
}

function readingsOf(grid: StatsByScale, row: TechnologyStatsRow): HeapReading[] {
  return grid.scales.flatMap((scale, index) => {
    const megabytes = heapMedianOf(row.byScale[index] ?? null)
    return megabytes === null ? [] : [{ scale, megabytes }]
  })
}

function meanOf(values: readonly number[]) {
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

export function leastSquaresSlope(readings: readonly HeapReading[]) {
  if (readings.length < 2) return null
  const meanScale = meanOf(readings.map(({ scale }) => scale))
  const meanMegabytes = meanOf(readings.map(({ megabytes }) => megabytes))
  const squaredScaleDeviations = readings.reduce(
    (sum, { scale }) => sum + (scale - meanScale) ** 2,
    0,
  )
  if (squaredScaleDeviations === 0) return null
  const crossDeviations = readings.reduce(
    (sum, { scale, megabytes }) => sum + (scale - meanScale) * (megabytes - meanMegabytes),
    0,
  )
  return crossDeviations / squaredScaleDeviations
}

export function kilobytesPerComponentOf(megabytesPerStep: number) {
  return (megabytesPerStep * kibibytesPerMebibyte) / scaleStepAdds.components
}

function hasRuns(row: TechnologyStatsRow) {
  return row.byScale.some((stats) => stats !== null)
}

function memoryRowOf(grid: StatsByScale, row: TechnologyStatsRow): MemoryRow {
  const readings = readingsOf(grid, row)
  const megabytesPerStep = leastSquaresSlope(readings)
  return {
    technology: row.technology,
    readings,
    megabytesPerStep,
    kilobytesPerComponent:
      megabytesPerStep === null ? null : kilobytesPerComponentOf(megabytesPerStep),
  }
}

export function memoryRowsOf(grid: StatsByScale, technologies: readonly string[]): MemoryRow[] {
  return grid.rows
    .filter((row) => technologies.includes(row.technology) && hasRuns(row))
    .map((row) => memoryRowOf(grid, row))
}

function technologiesWithoutRuns(grid: StatsByScale, technologies: readonly string[]) {
  const withRuns = new Set(grid.rows.filter(hasRuns).map(({ technology }) => technology))
  return technologies.filter((technology) => !withRuns.has(technology))
}

export function isSingleScale(grid: StatsByScale) {
  return grid.scales.length === 1
}

function cellsOf(grid: StatsByScale, technologies?: readonly string[]) {
  return grid.rows
    .filter((row) => technologies === undefined || technologies.includes(row.technology))
    .flatMap((row) => row.byScale.filter((stats): stats is CellStats => stats !== null))
}

function isHeapMeasured(grid: StatsByScale) {
  return cellsOf(grid).some((stats) => stats.mountHeapMb !== null)
}

export function heapUnmeasuredNote(grid: StatsByScale) {
  if (isHeapMeasured(grid)) return null
  const hasHeapReadings = cellsOf(grid).some((stats) => stats.mountHeapMeasuredRuns > 0)
  return hasHeapReadings
    ? 'Not shown: every memory reading was zero or below, so the measurement failed.'
    : 'Not measured: the browser gave no memory readings (Chrome needs --js-flags=--expose-gc and --enable-precise-memory-info).'
}

export function heapExclusionNote(grid: StatsByScale, technologies: readonly string[]) {
  const cells = cellsOf(grid, technologies)
  const excluded = cells.reduce((sum, stats) => sum + stats.mountHeapExcludedRuns, 0)
  const measured = cells.reduce((sum, stats) => sum + stats.mountHeapMeasuredRuns, 0)
  if (excluded === 0) return null
  return `Left out as failed readings: ${excluded} of ${measured}.`
}

export type MemoryAxis = {
  highestMb: number
  digits: number
}

const targetSteps = 4

const niceSteps = [1, 2, 5, 10] as const

function niceStepOf(rough: number) {
  const magnitude = 10 ** Math.floor(Math.log10(rough))
  const step = niceSteps.find((nice) => nice * magnitude >= rough) ?? niceSteps.at(-1) ?? 1
  return step * magnitude
}

function passMedians(grid: StatsByScale) {
  return grid.rows.flatMap((row) => readingsOf(grid, row).map(({ megabytes }) => megabytes))
}

export function memoryAxisOf(grid: StatsByScale): MemoryAxis {
  const largest = Math.max(1, ...passMedians(grid))
  const step = niceStepOf(largest / targetSteps)
  const stepCount = Math.ceil(largest / step)
  return { highestMb: stepCount * step, digits: Number.isInteger(step) ? 0 : 1 }
}

export function memoryAxisText(axis: MemoryAxis) {
  return formatFixed(axis.highestMb, 'MB', axis.digits)
}

export function memoryShare(megabytes: number, axis: MemoryAxis) {
  return Math.min(1, Math.max(0, megabytes / axis.highestMb))
}

export function largestKilobytesOf(grid: StatsByScale) {
  const rows = memoryRowsOf(
    grid,
    grid.rows.map(({ technology }) => technology),
  )
  return Math.max(0, ...rows.map(({ kilobytesPerComponent }) => kilobytesPerComponent ?? 0))
}

export type UnitFormat = {
  digits: number
  text: (value: number) => string
}

export type MemoryFormat = {
  megabytes: UnitFormat
  perComponent: UnitFormat
}

const wholeNumbersFrom = 100

export function unitFormatOf(values: readonly number[], unit: string): UnitFormat {
  const digits = Math.max(0, ...values.map(Math.abs)) < wholeNumbersFrom ? 1 : 0
  return { digits, text: (value) => `${fixedNumber(value, digits)} ${unit}` }
}

export function memoryFormatOf(grid: StatsByScale): MemoryFormat {
  const kilobytes = memoryRowsOf(
    grid,
    grid.rows.map(({ technology }) => technology),
  ).flatMap(({ kilobytesPerComponent }) =>
    kilobytesPerComponent === null ? [] : [kilobytesPerComponent],
  )
  return {
    megabytes: unitFormatOf(passMedians(grid), 'MB'),
    perComponent: unitFormatOf(kilobytes, 'KB'),
  }
}

export function readingAt(row: Pick<MemoryRow, 'readings'>, scale: number) {
  return row.readings.find((reading) => reading.scale === scale) ?? null
}

export type ShownValue = {
  text: string
  isMissing: boolean
}

function shownValue(text: string): ShownValue {
  return { text, isMissing: false }
}

export const noReading: ShownValue = { text: noReadingText, isMissing: true }

export const noFigure: ShownValue = { text: noFigureText, isMissing: true }

export function megabytesAt(row: MemoryRow, scale: number, format: MemoryFormat): ShownValue {
  const reading = readingAt(row, scale)
  return reading === null ? noFigure : shownValue(format.megabytes.text(reading.megabytes))
}

export function perComponentValue(row: MemoryRow, format: MemoryFormat): ShownValue {
  if (row.kilobytesPerComponent !== null) {
    return shownValue(format.perComponent.text(row.kilobytesPerComponent))
  }
  return row.readings.length === 0 ? noReading : noFigure
}

export function memoryValue(row: MemoryRow, grid: StatsByScale, format: MemoryFormat): ShownValue {
  const [onlyScale] = grid.scales
  if (isSingleScale(grid) && onlyScale !== undefined) {
    const value = megabytesAt(row, onlyScale, format)
    return value.isMissing ? noReading : value
  }
  return perComponentValue(row, format)
}

function readingsText(row: MemoryRow, format: MemoryFormat) {
  const parts = row.readings.map(
    ({ scale, megabytes }) => `${format.megabytes.text(megabytes)} at scale ${scale}`,
  )
  return `after mount: ${listText(parts)}`
}

export function memoryRowSpeech(row: MemoryRow, grid: StatsByScale, format: MemoryFormat) {
  if (row.readings.length === 0) return 'no memory reading'
  if (isSingleScale(grid)) return `${memoryValue(row, grid, format).text} after mount`
  const figure =
    row.kilobytesPerComponent === null
      ? 'no figure per component'
      : `${format.perComponent.text(row.kilobytesPerComponent)} per component`
  return `${figure}; ${readingsText(row, format)}`
}

function namesOf(rows: readonly MemoryRow[], nameOf: NameOf) {
  return listText(rows.map(({ technology }) => nameOf(technology)))
}

export function memoryNotes(
  rows: readonly MemoryRow[],
  grid: StatsByScale,
  nameOf: NameOf,
  technologies: readonly string[],
): string[] {
  const notes: string[] = []
  if (isSingleScale(grid)) {
    notes.push('One app scale, so no figure per component: it needs readings at two scales.')
  }
  const oneReading = isSingleScale(grid) ? [] : rows.filter(({ readings }) => readings.length === 1)
  if (oneReading.length > 0) {
    const verb = oneReading.length === 1 ? 'has' : 'have'
    notes.push(
      `${namesOf(oneReading, nameOf)} ${verb} a reading at one scale only: no figure per component.`,
    )
  }
  const noReading = rows.filter(({ readings }) => readings.length === 0)
  if (noReading.length > 0) {
    notes.push(`No memory reading for ${namesOf(noReading, nameOf)}.`)
  }
  const excluded = heapExclusionNote(grid, technologies)
  if (excluded !== null) notes.push(excluded)
  for (const technology of technologiesWithoutRuns(grid, technologies)) {
    notes.push(`${nameOf(technology)} has no runs in this scenario.`)
  }
  return notes
}
