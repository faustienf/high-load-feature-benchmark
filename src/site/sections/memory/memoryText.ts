import type { CellStats } from '../../../analysis/cellStats.ts'
import type { StatsByScale } from '../../../analysis/statsByScale.ts'
import { listText } from '../../format/listText.ts'
import type { NameOf, ShownValue } from '../blocks/blockText.ts'
import {
  missingRunText,
  namedScalesText,
  noFigure,
  noReading,
  noReadingText,
  scaleRunText,
} from '../blocks/blockText.ts'
import { usersText } from '../userScaling/userCountText.ts'
import type {
  ComponentCostRow,
  GridAtCpu,
  HeapCell,
  HeapStep,
  MemoryConditions,
  MemoryFormat,
  UnitFormat,
} from './memoryCosts.ts'
import { growthElsewhereOf, memoryFormatOf, minusSign, signedNumberText } from './memoryCosts.ts'

export type FigureShown = ShownValue & {
  isNegative: boolean
}

const noBreakSpace = '\u00a0'

export function figureValue(row: ComponentCostRow, format: MemoryFormat): FigureShown {
  const kilobytes = row.kilobytesPerComponent
  if (kilobytes === null) {
    return { ...(row.readings.length === 0 ? noReading : noFigure), isNegative: false }
  }
  const text = format.kilobytes.text(kilobytes)
  return { text, isMissing: false, isNegative: text.startsWith(minusSign) }
}

export type StepsText = {
  lead: string
  value: string
}

export function steadyStepsText(steps: readonly HeapStep[], format: UnitFormat): StepsText {
  const figures = steps.map(({ kilobytesPerComponent }) => kilobytesPerComponent)
  const lowest = signedNumberText(Math.min(...figures), format.digits)
  const highest = signedNumberText(Math.max(...figures), format.digits)
  if (lowest === highest) return { lead: 'every step', value: `${lowest} KB` }
  const separator = lowest.startsWith(minusSign) ? ' to ' : '–'
  return { lead: 'steps', value: `${lowest}${separator}${highest} KB` }
}

export function stepsSentence({ lead, value }: StepsText) {
  return `${lead} ${value}`
}

export function stepPointText(steps: readonly HeapStep[]) {
  return (to: number) => {
    const from = steps.find((step) => step.to === to)?.from
    return `the step from scale ${from ?? to} to ${to}`
  }
}

function runsLeftOutText(excludedRuns: number) {
  return excludedRuns === 1 ? '1 run left out' : `${excludedRuns} runs left out`
}

export function cellDeviationTexts(cell: HeapCell, format: MemoryFormat): string[] {
  if (cell.kind === 'no-run') return []
  const texts = cell.excludedRuns > 0 ? [runsLeftOutText(cell.excludedRuns)] : []
  if (cell.kind === 'reading' && cell.looseRange !== null) {
    const { digits } = format.megabytes
    const { lowest, highest } = cell.looseRange
    texts.push(`runs ${signedNumberText(lowest, digits)}–${signedNumberText(highest, digits)} MB`)
  }
  return texts
}

export function heapRowSpeech(row: ComponentCostRow, format: MemoryFormat) {
  const valueOf = (cell: HeapCell) => {
    if (cell.kind === 'reading') return format.megabytes.text(cell.megabytes)
    return cell.kind === 'no-run' ? missingRunText : noReadingText
  }
  return listText(row.cells.map((cell) => `${valueOf(cell)} at scale ${cell.scale}`))
}

export function rowDeviationTexts(row: ComponentCostRow, format: MemoryFormat): string[] {
  return row.cells.flatMap((cell) =>
    cellDeviationTexts(cell, format).map((text) => `scale ${cell.scale}: ${text}`),
  )
}

export function cpuText(cpu: number) {
  return `CPU${noBreakSpace}×${cpu}`
}

export function memoryConditionsText({ cpu, userCount }: MemoryConditions) {
  return `${usersText(userCount)} on the board at ${cpuText(cpu)}. No Score factor reads the heap.`
}

function cellsOf(grid: StatsByScale, technologies?: readonly string[]) {
  return grid.rows
    .filter((row) => technologies === undefined || technologies.includes(row.technology))
    .flatMap(({ byScale }) => byScale.filter((stats): stats is CellStats => stats !== null))
}

export function heapUnmeasuredNote(grid: StatsByScale) {
  const cells = cellsOf(grid)
  if (cells.some((stats) => stats.mountHeapMb !== null)) return null
  return cells.some((stats) => stats.mountHeapMeasuredRuns > 0)
    ? 'Not shown: every heap reading was zero or below, so the measurement failed.'
    : 'Not measured: the browser gave no heap readings (Chrome needs --js-flags=--expose-gc and --enable-precise-memory-info).'
}

export function heapExclusionNote(grid: StatsByScale, technologies: readonly string[]) {
  const cells = cellsOf(grid, technologies)
  const excluded = cells.reduce((sum, stats) => sum + stats.mountHeapExcludedRuns, 0)
  const measured = cells.reduce((sum, stats) => sum + stats.mountHeapMeasuredRuns, 0)
  if (excluded === 0) return null
  return `Left out as failed heap readings: ${excluded} of ${measured}.`
}

function namesOf(rows: readonly ComponentCostRow[], nameOf: NameOf) {
  return listText(rows.map(({ technology }) => nameOf(technology)))
}

function verbFor(rows: readonly ComponentCostRow[]) {
  return rows.length === 1 ? 'has' : 'have'
}

function missingRunsNotes(grid: StatsByScale, technologies: readonly string[], nameOf: NameOf) {
  return technologies.flatMap((technology) => {
    const row = grid.rows.find((candidate) => candidate.technology === technology)
    const missing = grid.scales.filter((_, index) => (row?.byScale[index] ?? null) === null)
    if (missing.length === 0) return []
    const name = nameOf(technology)
    return missing.length === grid.scales.length
      ? [`${name} has no runs in this scenario.`]
      : [`${name} has no runs at ${scaleRunText(missing, grid.scales)}.`]
  })
}

export function componentCostNotes(
  grid: StatsByScale,
  rows: readonly ComponentCostRow[],
  technologies: readonly string[],
  nameOf: NameOf,
): string[] {
  const notes: string[] = []
  const scaleCount = grid.scales.length
  if (scaleCount === 1) {
    notes.push('One app scale, so no figure per component: it needs medians at two app scales.')
  }
  const oneReading = rows.filter(({ readings }) => readings.length === 1)
  if (scaleCount > 1 && oneReading.length > 0) {
    notes.push(
      `${namesOf(oneReading, nameOf)} ${verbFor(oneReading)} a median at one app scale only: no figure per component.`,
    )
  }
  for (const row of rows) {
    if (row.kilobytesPerComponent !== null && row.readings.length < scaleCount) {
      const scales = row.readings.map(({ scale }) => scale)
      notes.push(
        `The figure of ${nameOf(row.technology)} fits ${namedScalesText(scales, grid.scales)} only.`,
      )
    }
  }
  const withoutReading = rows.filter(({ readings }) => readings.length === 0)
  if (withoutReading.length > 0) {
    notes.push(`No heap reading for ${namesOf(withoutReading, nameOf)}.`)
  }
  const format = memoryFormatOf(grid)
  for (const row of rows) {
    if (figureValue(row, format).isNegative) {
      notes.push(
        `${nameOf(row.technology)} keeps less heap as the app grows, so its medians are suspect.`,
      )
    }
  }
  const excluded = heapExclusionNote(grid, technologies)
  if (excluded !== null) notes.push(excluded)
  return [...notes, ...missingRunsNotes(grid, technologies, nameOf)]
}

export function cpusText(cpus: readonly number[]) {
  return listText(cpus.map(cpuText))
}

export function growthElsewhereNotes(
  rows: readonly ComponentCostRow[],
  others: readonly GridAtCpu[],
  nameOf: NameOf,
): string[] {
  return rows
    .filter(({ isUneven }) => isUneven)
    .flatMap(({ technology }) => {
      const { unevenAt, evenAt } = growthElsewhereOf(technology, others)
      const name = nameOf(technology)
      if (unevenAt.length > 0 && evenAt.length > 0) {
        return [
          `${name} grows unevenly at ${cpusText(unevenAt)} too, but evenly at ${cpusText(evenAt)}.`,
        ]
      }
      if (unevenAt.length > 0) return [`${name} grows unevenly at ${cpusText(unevenAt)} too.`]
      if (evenAt.length > 0) {
        return [
          `${name} grows evenly at ${cpusText(evenAt)}, so its uneven steps here may be run noise.`,
        ]
      }
      return []
    })
}
