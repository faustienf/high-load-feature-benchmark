import type { CellStats } from '../../../analysis/cellStats.ts'
import { heapTolerance } from '../../../analysis/cellStats.ts'
import type { StatsByScale, TechnologyStatsRow } from '../../../analysis/statsByScale.ts'
import { getAppSize } from '../../../core/appLoad.ts'
import { fixedNumber } from '../../format/alignedFormat.ts'
import { countText } from '../../format/numberText.ts'
import { shareOfLargest } from '../../ui/meterStyle.ts'
import type { StripCell } from '../blocks/dotStrip.ts'
import { scaleStepAdds } from '../blocks/scaleStep.ts'
import type { StripAxis } from '../blocks/stripAxis.ts'
import { linearAxisOf } from '../blocks/stripAxis.ts'

export const kibibytesPerMebibyte = 1024

export const componentsPerScaleStepText = countText(scaleStepAdds.components)

export function appComponentsAt(scale: number) {
  return getAppSize(scale).components
}

export type MemoryConditions = {
  cpu: number
  userCount: number
}

export type LineFit = {
  slope: number
  intercept: number
}

export type HeapRange = {
  lowest: number
  highest: number
}

export type HeapCell =
  | { scale: number; kind: 'no-run' }
  | { scale: number; kind: 'no-reading'; excludedRuns: number }
  | {
      scale: number
      kind: 'reading'
      megabytes: number
      excludedRuns: number
      looseRange: HeapRange | null
    }

export type HeapReading = {
  scale: number
  megabytes: number
  spreadMb: number
}

export type HeapStep = {
  from: number
  to: number
  kilobytesPerComponent: number
  isOffLine: boolean
}

export type ComponentCostRow = {
  technology: string
  cells: readonly HeapCell[]
  readings: readonly HeapReading[]
  fit: LineFit | null
  kilobytesPerComponent: number | null
  steps: readonly HeapStep[]
  isUneven: boolean
}

export type GridAtCpu = {
  cpu: number
  grid: StatsByScale
}

export type CpuDifference = {
  cpus: readonly number[]
  largestMb: number
  largestKb: number | null
}

export type GrowthElsewhere = {
  unevenAt: readonly number[]
  evenAt: readonly number[]
}

const significantDigits = 12

export function withoutFloatNoise(value: number) {
  return Number(value.toPrecision(significantDigits))
}

export const minusSign = '−'

const nonZeroDigit = /[1-9]/

export function signedNumberText(value: number, digits: number) {
  const shown = fixedNumber(withoutFloatNoise(value), digits)
  return nonZeroDigit.test(shown) ? shown.replace('-', minusSign) : fixedNumber(0, digits)
}

export function atMostText(value: number, digits: number) {
  const scale = 10 ** digits
  return fixedNumber(Math.ceil(withoutFloatNoise(value * scale)) / scale, digits)
}

export const heapDifferenceDigits = 1

export function isWithinHeapTolerance(megabytes: number) {
  return Math.abs(megabytes) <= heapTolerance.minMb
}

function heapCellOf(stats: CellStats | null, scale: number): HeapCell {
  if (stats === null) return { scale, kind: 'no-run' }
  const heap = stats.mountHeapMb
  const excludedRuns = stats.mountHeapExcludedRuns
  if (heap === null) return { scale, kind: 'no-reading', excludedRuns }
  const isLoose = withoutFloatNoise(heap.max - heap.min) >= heapTolerance.minMb
  return {
    scale,
    kind: 'reading',
    megabytes: heap.median,
    excludedRuns,
    looseRange: isLoose ? { lowest: heap.min, highest: heap.max } : null,
  }
}

function readingsOf(row: TechnologyStatsRow, scales: readonly number[]): HeapReading[] {
  return scales.flatMap((scale, index) => {
    const heap = row.byScale[index]?.mountHeapMb ?? null
    return heap === null ? [] : [{ scale, megabytes: heap.median, spreadMb: heap.max - heap.min }]
  })
}

function meanOf(values: readonly number[]) {
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function leastSquaresFit(readings: readonly HeapReading[]): LineFit | null {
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
  const slope = crossDeviations / squaredScaleDeviations
  return { slope, intercept: meanMegabytes - slope * meanScale }
}

function kilobytesPerComponentOf(megabytesPerScaleStep: number) {
  return (megabytesPerScaleStep * kibibytesPerMebibyte) / scaleStepAdds.components
}

export function isStepOffLine(addedMb: number, expectedMb: number, spreadSumMb: number) {
  const toleranceMb = Math.max(
    heapTolerance.minMb,
    (Math.abs(expectedMb) * heapTolerance.percentOfLargest) / 100,
    spreadSumMb,
  )
  return Math.abs(withoutFloatNoise(addedMb - expectedMb)) > withoutFloatNoise(toleranceMb)
}

const leastStepReadings = 3

function stepsOf(readings: readonly HeapReading[], fit: LineFit | null): HeapStep[] {
  if (fit === null || readings.length < leastStepReadings) return []
  return readings.slice(1).flatMap((reading, index) => {
    const previous = readings[index]
    if (previous === undefined) return []
    const span = reading.scale - previous.scale
    const addedMb = reading.megabytes - previous.megabytes
    return [
      {
        from: previous.scale,
        to: reading.scale,
        kilobytesPerComponent: kilobytesPerComponentOf(addedMb / span),
        isOffLine: isStepOffLine(addedMb, fit.slope * span, previous.spreadMb + reading.spreadMb),
      },
    ]
  })
}

function componentCostRowOf(grid: StatsByScale, row: TechnologyStatsRow): ComponentCostRow {
  const readings = readingsOf(row, grid.scales)
  const fit = leastSquaresFit(readings)
  const steps = stepsOf(readings, fit)
  return {
    technology: row.technology,
    cells: grid.scales.map((scale, index) => heapCellOf(row.byScale[index] ?? null, scale)),
    readings,
    fit,
    kilobytesPerComponent: fit === null ? null : kilobytesPerComponentOf(fit.slope),
    steps,
    isUneven: steps.some(({ isOffLine }) => isOffLine),
  }
}

function hasRuns(row: TechnologyStatsRow) {
  return row.byScale.some((stats) => stats !== null)
}

export function componentCostRowsOf(
  grid: StatsByScale,
  technologies: readonly string[],
): ComponentCostRow[] {
  return grid.rows
    .filter((row) => technologies.includes(row.technology) && hasRuns(row))
    .map((row) => componentCostRowOf(grid, row))
}

function passRowsOf(grid: StatsByScale) {
  return componentCostRowsOf(
    grid,
    grid.rows.map(({ technology }) => technology),
  )
}

function mediansOf(rows: readonly ComponentCostRow[]) {
  return rows.flatMap(({ readings }) => readings.map(({ megabytes }) => megabytes))
}

function figuresOf(rows: readonly ComponentCostRow[]) {
  return rows.flatMap(({ kilobytesPerComponent }) =>
    kilobytesPerComponent === null ? [] : [kilobytesPerComponent],
  )
}

function stepFiguresOf(rows: readonly ComponentCostRow[]) {
  return rows.flatMap(({ steps }) =>
    steps.map(({ kilobytesPerComponent }) => kilobytesPerComponent),
  )
}

export type UnitFormat = {
  digits: number
  text: (value: number) => string
}

const wholeNumbersFrom = 100

function unitFormatOf(values: readonly number[], unit: string): UnitFormat {
  const digits = Math.max(0, ...values.map(Math.abs)) < wholeNumbersFrom ? 1 : 0
  return { digits, text: (value) => `${signedNumberText(value, digits)} ${unit}` }
}

export type MemoryFormat = {
  megabytes: UnitFormat
  kilobytes: UnitFormat
}

export function memoryFormatOf(grid: StatsByScale): MemoryFormat {
  const rows = passRowsOf(grid)
  return {
    megabytes: unitFormatOf(mediansOf(rows), 'MB'),
    kilobytes: unitFormatOf([...figuresOf(rows), ...stepFiguresOf(rows)], 'KB'),
  }
}

export function heapAxisOf(grid: StatsByScale): StripAxis {
  return linearAxisOf(mediansOf(passRowsOf(grid)), 'MB')
}

export function heapStripCellsOf(
  row: ComponentCostRow,
  format: MemoryFormat,
  axis: StripAxis,
): StripCell[] {
  return row.cells.map((cell) => ({
    point: cell.scale,
    reading:
      cell.kind === 'reading'
        ? {
            share: axis.shareOf(cell.megabytes),
            number: signedNumberText(cell.megabytes, format.megabytes.digits),
            unit: 'MB',
          }
        : null,
  }))
}

export function largestFigureOf(grid: StatsByScale) {
  return Math.max(0, ...figuresOf(passRowsOf(grid)))
}

export function figureShare(kilobytes: number | null, largest: number) {
  return kilobytes === null ? null : shareOfLargest(Math.max(0, kilobytes), largest)
}

const leastFiguresForBound = 2

export function lowestFigureOf(grid: StatsByScale) {
  const figures = figuresOf(passRowsOf(grid))
  if (figures.length < leastFiguresForBound) return null
  const lowest = Math.min(...figures)
  return lowest > 0 ? lowest : null
}

export function largestRunSpreadOf(grid: StatsByScale) {
  const spreads = grid.rows.flatMap(({ byScale }) =>
    byScale.flatMap((stats) => {
      const heap = stats?.mountHeapMb ?? null
      return heap === null ? [] : [heap.max - heap.min]
    }),
  )
  return spreads.length === 0 ? null : Math.max(...spreads)
}

export function hasFallingMedianIn(grid: StatsByScale) {
  return passRowsOf(grid).some(({ readings }) =>
    readings.some(({ megabytes }, index) => megabytes < (readings[index - 1]?.megabytes ?? 0)),
  )
}

export function hasAnyStepIn(grid: StatsByScale) {
  return passRowsOf(grid).some(({ steps }) => steps.length > 0)
}

export function steadyInterceptRangeOf(grid: StatsByScale): HeapRange | null {
  const intercepts = passRowsOf(grid).flatMap(({ readings, fit, isUneven }) =>
    fit === null || fit.slope <= 0 || isUneven || readings.length < leastStepReadings
      ? []
      : [withoutFloatNoise(fit.intercept)],
  )
  if (intercepts.length === 0) return null
  return { lowest: Math.min(...intercepts), highest: Math.max(...intercepts) }
}

function medianAt(grid: StatsByScale, technology: string, scale: number) {
  const index = grid.scales.indexOf(scale)
  const row = grid.rows.find((candidate) => candidate.technology === technology)
  if (index === -1 || row === undefined) return null
  return row.byScale[index]?.mountHeapMb?.median ?? null
}

function medianDifferencesAt(base: StatsByScale, other: StatsByScale) {
  return base.rows.flatMap(({ technology }) =>
    base.scales.flatMap((scale) => {
      const baseMedian = medianAt(base, technology, scale)
      const otherMedian = medianAt(other, technology, scale)
      return baseMedian === null || otherMedian === null ? [] : [Math.abs(baseMedian - otherMedian)]
    }),
  )
}

function readingsAt(readings: readonly HeapReading[], scales: ReadonlySet<number>) {
  return readings.filter(({ scale }) => scales.has(scale))
}

function scalesOf(readings: readonly HeapReading[]) {
  return new Set(readings.map(({ scale }) => scale))
}

function sharedFigureDifference(row: ComponentCostRow, otherRow: ComponentCostRow) {
  const shared = readingsAt(row.readings, scalesOf(otherRow.readings))
  const fit = leastSquaresFit(shared)
  const otherFit = leastSquaresFit(readingsAt(otherRow.readings, scalesOf(shared)))
  return fit === null || otherFit === null
    ? []
    : [Math.abs(kilobytesPerComponentOf(fit.slope) - kilobytesPerComponentOf(otherFit.slope))]
}

function figureDifferencesAt(base: StatsByScale, other: StatsByScale) {
  const otherRows = passRowsOf(other)
  return passRowsOf(base).flatMap((row) => {
    const otherRow = otherRows.find(({ technology }) => technology === row.technology)
    return otherRow === undefined ? [] : sharedFigureDifference(row, otherRow)
  })
}

export function cpuDifferenceOf(
  base: StatsByScale,
  others: readonly GridAtCpu[],
): CpuDifference | null {
  const compared = others.flatMap(({ cpu, grid }) => {
    const medianDifferences = medianDifferencesAt(base, grid)
    if (medianDifferences.length === 0) return []
    return [
      {
        cpu,
        largestMb: Math.max(...medianDifferences),
        figureDifferences: figureDifferencesAt(base, grid),
      },
    ]
  })
  if (compared.length === 0) return null
  const figureDifferences = compared.flatMap(({ figureDifferences }) => figureDifferences)
  return {
    cpus: compared.map(({ cpu }) => cpu),
    largestMb: Math.max(...compared.map(({ largestMb }) => largestMb)),
    largestKb: figureDifferences.length === 0 ? null : Math.max(...figureDifferences),
  }
}

export function growthElsewhereOf(
  technology: string,
  others: readonly GridAtCpu[],
): GrowthElsewhere {
  const growths = others.flatMap(({ cpu, grid }) => {
    const row = componentCostRowsOf(grid, [technology])[0]
    return row === undefined || row.readings.length < leastStepReadings
      ? []
      : [{ cpu, isUneven: row.isUneven }]
  })
  return {
    unevenAt: growths.filter(({ isUneven }) => isUneven).map(({ cpu }) => cpu),
    evenAt: growths.filter(({ isUneven }) => !isUneven).map(({ cpu }) => cpu),
  }
}
