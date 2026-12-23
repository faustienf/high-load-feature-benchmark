import { describe, expect, it } from 'vitest'
import type { CellStats } from '../../../analysis/cellStats.ts'
import type { Spread } from '../../../analysis/spread.ts'
import type { StatsByScale } from '../../../analysis/statsByScale.ts'
import { buildStatsByScale } from '../../../analysis/statsByScale.ts'
import { passScenarioLike, technologies } from '../../../analysis/testing/goldenCases.ts'
import { buildPalette } from '../../palette/palette.ts'
import { stripBlocksOf, stripLabelsOf } from '../blocks/dotStrip.ts'
import type { ComponentCostRow, HeapCell } from './memoryCosts.ts'
import {
  atMostText,
  componentCostRowsOf,
  cpuDifferenceOf,
  figureShare,
  growthElsewhereOf,
  hasFallingMedianIn,
  heapAxisOf,
  heapDifferenceDigits,
  heapStripCellsOf,
  isStepOffLine,
  isWithinHeapTolerance,
  largestFigureOf,
  largestRunSpreadOf,
  lowestFigureOf,
  memoryFormatOf,
  signedNumberText,
  steadyInterceptRangeOf,
  withoutFloatNoise,
} from './memoryCosts.ts'
import {
  cellDeviationTexts,
  componentCostNotes,
  figureValue,
  growthElsewhereNotes,
  heapExclusionNote,
  heapRowSpeech,
  heapUnmeasuredNote,
  memoryConditionsText,
  rowDeviationTexts,
  steadyStepsText,
  stepPointText,
  stepsSentence,
} from './memoryText.ts'

const nbsp = '\u00a0'
const palette = buildPalette(technologies)
const nameOf = (technology: string) => palette.of(technology).label

function gridAt(cpuSlowdown: number) {
  return buildStatsByScale(
    passScenarioLike({ userCount: 400, cpuSlowdown }).resultsByScale,
    technologies,
  )
}

const base = gridAt(1)
const other = gridAt(4)
const rows = componentCostRowsOf(base, technologies)
const otherRows = componentCostRowsOf(other, technologies)
const format = memoryFormatOf(base)

function rowOf(technology: string, from: readonly ComponentCostRow[] = rows) {
  const row = from.find((candidate) => candidate.technology === technology)
  if (row === undefined) throw new Error(`no row for ${technology}`)
  return row
}

function stepFiguresOf(row: ComponentCostRow) {
  return row.steps.map(({ kilobytesPerComponent }) => signedNumberText(kilobytesPerComponent, 1))
}

function stepsTextOf(row: ComponentCostRow) {
  return stepsSentence(steadyStepsText(row.steps, format.kilobytes))
}

function withCells(
  grid: StatsByScale,
  change: (stats: CellStats, scale: number, technology: string) => CellStats | null,
): StatsByScale {
  return {
    scales: grid.scales,
    rows: grid.rows.map((row) => ({
      technology: row.technology,
      byScale: row.byScale.map((stats, index) =>
        stats === null ? null : change(stats, grid.scales[index] ?? 0, row.technology),
      ),
    })),
  }
}

function withCellOf(
  grid: StatsByScale,
  technology: string,
  scales: readonly number[],
  change: (stats: CellStats) => CellStats | null,
) {
  return withCells(grid, (stats, scale, rowTechnology) =>
    rowTechnology === technology && scales.includes(scale) ? change(stats) : stats,
  )
}

function withHeapOf(
  grid: StatsByScale,
  technology: string,
  change: (heap: Spread, scale: number) => Spread,
) {
  return withCells(grid, (stats, scale, rowTechnology) =>
    rowTechnology !== technology || stats.mountHeapMb === null
      ? stats
      : { ...stats, mountHeapMb: change(stats.mountHeapMb, scale) },
  )
}

function onlyScales(grid: StatsByScale, kept: readonly number[]): StatsByScale {
  const indexes = kept.map((scale) => grid.scales.indexOf(scale))
  return {
    scales: kept,
    rows: grid.rows.map((row) => ({
      technology: row.technology,
      byScale: indexes.map((index) => row.byScale[index] ?? null),
    })),
  }
}

function withoutHeapAt(grid: StatsByScale, technology: string, scales: readonly number[]) {
  return withCellOf(grid, technology, scales, (stats) => ({ ...stats, mountHeapMb: null }))
}

function cellAt(row: ComponentCostRow, scale: number): HeapCell {
  const cell = row.cells.find((candidate) => candidate.scale === scale)
  if (cell === undefined) throw new Error(`no cell at scale ${scale}`)
  return cell
}

describe('heap per component', () => {
  it('fits KB per component over the app scales', () => {
    expect(rows.map((row) => [row.technology, figureValue(row, format).text])).toEqual([
      ['reatom', '10.6 KB'],
      ['redux', '9.5 KB'],
      ['jotai', '5.8 KB'],
      ['nanostores', '9.9 KB'],
      ['zustand', '6.6 KB'],
      ['xstate', '10.2 KB'],
      ['tanstack-query', '14.2 KB'],
    ])
    const otherFormat = memoryFormatOf(other)
    expect(otherRows.map((row) => figureValue(row, otherFormat).text)).toEqual([
      '10.6 KB',
      '9.5 KB',
      '5.8 KB',
      '9.8 KB',
      '6.6 KB',
      '10.2 KB',
      '14.3 KB',
    ])
    expect(rows.every((row) => !figureValue(row, format).isNegative)).toBe(true)
  })

  it('reads one cell per app scale with its median', () => {
    expect(base.scales).toEqual([1, 2, 3, 4])
    expect(
      rowOf('jotai').cells.map((cell) =>
        cell.kind === 'reading' ? format.megabytes.text(cell.megabytes) : cell.kind,
      ),
    ).toEqual(['10.0 MB', '17.3 MB', '24.7 MB', '31.9 MB'])
    expect(rows.flatMap((row) => rowDeviationTexts(row, format))).toEqual([])
  })

  it('gives the steps a figure is fitted through', () => {
    expect(rows.filter(({ isUneven }) => !isUneven).map(stepsTextOf)).toEqual([
      'steps 10.5–10.7 KB',
      'steps 9.4–9.5 KB',
      'steps 5.7–5.8 KB',
      'steps 9.8–9.9 KB',
      'steps 6.5–6.7 KB',
      'every step 10.2 KB',
    ])
    const tanstack = rowOf('tanstack-query')
    expect(stepFiguresOf(tanstack)).toEqual(['14.5', '12.1', '16.7'])
    expect(tanstack.steps.map(({ isOffLine }) => isOffLine)).toEqual([false, true, true])
    const otherTanstack = rowOf('tanstack-query', otherRows)
    expect(stepFiguresOf(otherTanstack)).toEqual(['14.5', '12.3', '16.8'])
    expect(otherTanstack.steps.map(({ isOffLine }) => isOffLine)).toEqual([false, true, true])
    expect(rows.filter(({ isUneven }) => isUneven).map(({ technology }) => technology)).toEqual([
      'tanstack-query',
    ])
    expect(
      otherRows.filter(({ isUneven }) => isUneven).map(({ technology }) => technology),
    ).toEqual(['tanstack-query'])
    expect(stepPointText(tanstack.steps)(3)).toBe('the step from scale 2 to 3')
  })

  it('puts the medians of every library on one axis of the pass', () => {
    const axis = heapAxisOf(base)
    expect([axis.startText, axis.endText]).toEqual(['0', '80 MB'])
    const cells = heapStripCellsOf(rowOf('tanstack-query'), format, axis)
    expect(stripLabelsOf(cells).map(({ text }) => text)).toEqual([
      '22.2',
      '40.6',
      '56.0',
      '77.2 MB',
    ])
    const { readings } = rowOf('tanstack-query')
    expect(stripBlocksOf(cells)?.map(({ endShare }) => endShare * 80)).toEqual(
      readings.map(({ megabytes }) => expect.closeTo(megabytes, 9)),
    )
  })

  it('says every median with its app scale, the missing ones too', () => {
    const [row] = componentCostRowsOf(
      withCellOf(withoutHeapAt(base, 'xstate', [2]), 'xstate', [3], () => null),
      ['xstate'],
    )
    if (row === undefined) throw new Error('no row for xstate')
    expect(heapRowSpeech(row, format)).toBe(
      '14.9 MB at scale 1, no reading at scale 2, no run at scale 3 and 53.8 MB at scale 4',
    )
    const cells = heapStripCellsOf(row, format, heapAxisOf(base))
    expect(stripLabelsOf(cells).map(({ text }) => text)).toEqual(['1: 14.9', '4: 53.8 MB'])
  })

  it('draws the figure bars on the largest figure of the pass', () => {
    const largest = largestFigureOf(base)
    expect(format.kilobytes.text(largest)).toBe('14.2 KB')
    expect(format.kilobytes.text(lowestFigureOf(base) ?? 0)).toBe('5.8 KB')
    expect(
      rows.map((row) => (figureShare(row.kilobytesPerComponent, largest) ?? -1).toFixed(3)),
    ).toEqual(['0.746', '0.666', '0.405', '0.695', '0.463', '0.719', '1.000'])
    expect(format.megabytes.digits).toBe(1)
    expect(format.kilobytes.digits).toBe(1)
    expect(figureShare(null, largest)).toBeNull()
    expect(figureShare(3, 0)).toBe(0)
  })

  it('finds the fixed part of the lines that grow evenly', () => {
    const range = steadyInterceptRangeOf(base)
    expect(signedNumberText(range?.lowest ?? -1, 1)).toBe('1.5')
    expect(signedNumberText(range?.highest ?? -1, 1)).toBe('4.2')
    const otherRange = steadyInterceptRangeOf(other)
    expect(signedNumberText(otherRange?.lowest ?? -1, 1)).toBe('1.5')
    expect(signedNumberText(otherRange?.highest ?? -1, 1)).toBe('4.1')
    expect(steadyInterceptRangeOf(onlyScales(base, [1, 2]))).toBeNull()
  })

  it('reads the run spread and the exclusions over the whole pass', () => {
    expect(atMostText(largestRunSpreadOf(base) ?? -1, 1)).toBe('0.2')
    expect(heapExclusionNote(base, technologies)).toBeNull()
  })

  it('measures how far other CPU slowdowns move the medians and the figures', () => {
    const difference = cpuDifferenceOf(base, [{ cpu: 4, grid: other }])
    expect(difference?.cpus).toEqual([4])
    expect(atMostText(difference?.largestMb ?? -1, heapDifferenceDigits)).toBe('0.3')
    expect(atMostText(difference?.largestKb ?? -1, heapDifferenceDigits)).toBe('0.1')
    expect(isWithinHeapTolerance(withoutFloatNoise(difference?.largestMb ?? 2))).toBe(true)
    expect(isWithinHeapTolerance(1.5)).toBe(false)
    expect(
      atMostText(
        cpuDifferenceOf(base, [{ cpu: 4, grid: onlyScales(other, [2, 3]) }])?.largestKb ?? -1,
        heapDifferenceDigits,
      ),
    ).toBe('0.2')
    expect(
      atMostText(
        cpuDifferenceOf(onlyScales(base, [1, 2]), [{ cpu: 4, grid: other }])?.largestKb ?? -1,
        heapDifferenceDigits,
      ),
    ).toBe('0.1')
    expect(cpuDifferenceOf(base, [])).toBeNull()
    expect(cpuDifferenceOf(base, [{ cpu: 4, grid: onlyScales(other, []) }])).toBeNull()
  })

  it('checks whether an uneven library is uneven at the other slowdowns too', () => {
    expect(growthElsewhereOf('tanstack-query', [{ cpu: 4, grid: other }])).toEqual({
      unevenAt: [4],
      evenAt: [],
    })
    expect(componentCostNotes(base, rows, technologies, nameOf)).toEqual([])
    expect(growthElsewhereNotes(rows, [{ cpu: 4, grid: other }], nameOf)).toEqual([
      `TanStack Query grows unevenly at CPU${nbsp}×4 too.`,
    ])
    expect(growthElsewhereNotes(otherRows, [{ cpu: 1, grid: base }], nameOf)).toEqual([
      `TanStack Query grows unevenly at CPU${nbsp}×1 too.`,
    ])
    expect(growthElsewhereNotes(rows, [], nameOf)).toEqual([])
  })

  it('names what the board holds and that no Score factor reads the heap', () => {
    expect(memoryConditionsText({ cpu: 1, userCount: 400 })).toBe(
      `400${nbsp}users on the board at CPU${nbsp}×1. No Score factor reads the heap.`,
    )
  })

  it('prints fitted numbers without float noise', () => {
    expect(signedNumberText(4.149999999999999, 1)).toBe('4.2')
    expect(signedNumberText(1.9499999999999957, 1)).toBe('2.0')
    expect(signedNumberText(1.9500000000000028, 1)).toBe('2.0')
    expect(signedNumberText(4.049999999999997, 1)).toBe('4.1')
    expect(signedNumberText(-0.04, 1)).toBe('0.0')
    expect(signedNumberText(-0.3, 1)).toBe('−0.3')
    expect(atMostText(0.30000000000000426, 1)).toBe('0.3')
    expect(atMostText(0.0866, 1)).toBe('0.1')
    expect(atMostText(0.14, 1)).toBe('0.2')
  })

  it('prints a median of two kept readings the same in the table and on cards', () => {
    const median = (10.1 + 10.2) / 2
    expect(format.megabytes.text(median)).toBe('10.2 MB')
    expect(signedNumberText(median, format.megabytes.digits)).toBe('10.2')
  })

  it('puts a step off the line only past every tolerance', () => {
    expect(isStepOffLine(11, 10, 0)).toBe(false)
    expect(isStepOffLine(11.01, 10, 0)).toBe(true)
    expect(isStepOffLine(22, 20, 0)).toBe(false)
    expect(isStepOffLine(22.01, 20, 0)).toBe(true)
    expect(isStepOffLine(11.5, 10, 1.5)).toBe(false)
    expect(isStepOffLine(11.5, 10, 0)).toBe(true)
  })
})

describe('heap per component with missing or odd data', () => {
  it('has no figure with one app scale', () => {
    const oneScale = onlyScales(base, [1])
    const oneScaleRows = componentCostRowsOf(oneScale, technologies)
    expect(oneScaleRows.every(({ kilobytesPerComponent }) => kilobytesPerComponent === null)).toBe(
      true,
    )
    expect(oneScaleRows.every(({ steps }) => steps.length === 0)).toBe(true)
    expect(componentCostNotes(oneScale, oneScaleRows, technologies, nameOf)).toEqual([
      'One app scale, so no figure per component: it needs medians at two app scales.',
    ])
  })

  it('normalizes a step over a missing scale', () => {
    const gap = onlyScales(base, [1, 2, 4])
    const gapFormat = memoryFormatOf(gap)
    const tanstack = rowOf('tanstack-query', componentCostRowsOf(gap, technologies))
    expect(figureValue(tanstack, gapFormat).text).toBe('14.4 KB')
    expect(tanstack.steps.map(({ from, to }) => [from, to])).toEqual([
      [1, 2],
      [2, 4],
    ])
    expect(tanstack.isUneven).toBe(false)
    expect(stepsSentence(steadyStepsText(tanstack.steps, gapFormat.kilobytes))).toBe(
      'steps 14.4–14.5 KB',
    )
  })

  it('fits two scales without steps', () => {
    const two = onlyScales(base, [1, 2])
    const twoRows = componentCostRowsOf(two, technologies)
    expect(figureValue(rowOf('zustand', twoRows), memoryFormatOf(two)).text).toBe('6.7 KB')
    expect(twoRows.every(({ steps, isUneven }) => steps.length === 0 && !isUneven)).toBe(true)
  })

  it('names a figure fitted over some scales and a row with one median', () => {
    const missing = withoutHeapAt(base, 'redux', [3])
    const missingRows = componentCostRowsOf(missing, technologies)
    const redux = rowOf('redux', missingRows)
    expect(cellAt(redux, 3)).toEqual({ scale: 3, kind: 'no-reading', excludedRuns: 0 })
    expect(componentCostNotes(missing, missingRows, technologies, nameOf)).toEqual([
      'The figure of Redux Toolkit fits scales 1, 2 and 4 only.',
    ])
    const one = withoutHeapAt(base, 'redux', [2, 3, 4])
    const oneRows = componentCostRowsOf(one, technologies)
    expect(figureValue(rowOf('redux', oneRows), format)).toEqual({
      text: '–',
      isMissing: true,
      isNegative: false,
    })
    expect(componentCostNotes(one, oneRows, technologies, nameOf)).toEqual([
      'Redux Toolkit has a median at one app scale only: no figure per component.',
    ])
  })

  it('names a library with no heap reading', () => {
    const noHeap = withoutHeapAt(base, 'zustand', [1, 2, 3, 4])
    const noHeapRows = componentCostRowsOf(noHeap, technologies)
    expect(figureValue(rowOf('zustand', noHeapRows), format)).toEqual({
      text: 'no reading',
      isMissing: true,
      isNegative: false,
    })
    expect(componentCostNotes(noHeap, noHeapRows, technologies, nameOf)).toEqual([
      'No heap reading for Zustand.',
    ])
  })

  it('says in the cell and in a note how many heap readings were left out', () => {
    const excluded = withCellOf(base, 'reatom', [1], (stats) => ({
      ...stats,
      mountHeapExcludedRuns: 1,
    }))
    const excludedRows = componentCostRowsOf(excluded, technologies)
    expect(cellDeviationTexts(cellAt(rowOf('reatom', excludedRows), 1), format)).toEqual([
      '1 run left out',
    ])
    expect(rowDeviationTexts(rowOf('reatom', excludedRows), format)).toEqual([
      'scale 1: 1 run left out',
    ])
    expect(heapExclusionNote(excluded, technologies)).toBe(
      'Left out as failed heap readings: 1 of 84.',
    )
    expect(heapExclusionNote(excluded, ['zustand'])).toBeNull()
    expect(componentCostNotes(excluded, excludedRows, technologies, nameOf)).toEqual([
      'Left out as failed heap readings: 1 of 84.',
    ])
    const allLeftOut = withCellOf(base, 'reatom', [1], (stats) => ({
      ...stats,
      mountHeapMb: null,
      mountHeapExcludedRuns: 3,
    }))
    const allLeftOutCell = cellAt(rowOf('reatom', componentCostRowsOf(allLeftOut, technologies)), 1)
    expect(allLeftOutCell.kind).toBe('no-reading')
    expect(cellDeviationTexts(allLeftOutCell, format)).toEqual(['3 runs left out'])
  })

  it('prints the range of loose runs and widens the step tolerance by it', () => {
    const loose = withHeapOf(base, 'tanstack-query', (heap, scale) =>
      scale === 3 ? { ...heap, min: heap.median - 3.4, max: heap.median } : heap,
    )
    const tanstack = rowOf('tanstack-query', componentCostRowsOf(loose, technologies))
    expect(cellDeviationTexts(cellAt(tanstack, 3), format)).toEqual(['runs 52.6–56.0 MB'])
    expect(tanstack.isUneven).toBe(false)
    expect(growthElsewhereNotes(rows, [{ cpu: 4, grid: loose }], nameOf)).toEqual([
      `TanStack Query grows evenly at CPU${nbsp}×4, so its uneven steps here may be run noise.`,
    ])
    expect(
      growthElsewhereNotes(
        rows,
        [
          { cpu: 2, grid: other },
          { cpu: 4, grid: loose },
        ],
        nameOf,
      ),
    ).toEqual([`TanStack Query grows unevenly at CPU${nbsp}×2 too, but evenly at CPU${nbsp}×4.`])
  })

  it('marks a figure that falls as the app grows', () => {
    const falling = withHeapOf(base, 'zustand', (heap, scale) => ({
      ...heap,
      median: 40 - scale * 2,
      min: 40 - scale * 2,
      max: 40 - scale * 2,
    }))
    const fallingRows = componentCostRowsOf(falling, technologies)
    const zustand = rowOf('zustand', fallingRows)
    const fallingFormat = memoryFormatOf(falling)
    expect(figureValue(zustand, fallingFormat)).toEqual({
      text: '−1.6 KB',
      isMissing: false,
      isNegative: true,
    })
    expect(figureShare(zustand.kilobytesPerComponent, largestFigureOf(falling))).toBe(0)
    expect(stripBlocksOf(heapStripCellsOf(zustand, fallingFormat, heapAxisOf(falling)))).toBeNull()
    expect([hasFallingMedianIn(base), hasFallingMedianIn(falling)]).toEqual([false, true])
    expect(stepsSentence(steadyStepsText(zustand.steps, fallingFormat.kilobytes))).toBe(
      'every step −1.6 KB',
    )
    expect(componentCostNotes(falling, fallingRows, technologies, nameOf)).toEqual([
      'Zustand keeps less heap as the app grows, so its medians are suspect.',
    ])
    expect(steadyInterceptRangeOf(falling)).toEqual({ lowest: 1.6, highest: 4.15 })
  })

  it('joins a step range with a negative end by words', () => {
    const steps = [
      { from: 1, to: 2, kilobytesPerComponent: -0.3, isOffLine: false },
      { from: 2, to: 3, kilobytesPerComponent: 1.2, isOffLine: false },
    ]
    expect(stepsSentence(steadyStepsText(steps, format.kilobytes))).toBe('steps −0.3 to 1.2 KB')
  })

  it('says whether the heap readings failed or were not measured', () => {
    const unmeasured = withCells(base, (stats) => ({
      ...stats,
      mountHeapMb: null,
      mountHeapMeasuredRuns: 0,
    }))
    const failed = withCells(base, (stats) => ({
      ...stats,
      mountHeapMb: null,
      mountHeapMeasuredRuns: 3,
    }))
    expect(heapUnmeasuredNote(unmeasured)).toBe(
      'Not measured: the browser gave no heap readings (Chrome needs --js-flags=--expose-gc and --enable-precise-memory-info).',
    )
    expect(heapUnmeasuredNote(failed)).toBe(
      'Not shown: every heap reading was zero or below, so the measurement failed.',
    )
    expect(heapUnmeasuredNote(base)).toBeNull()
  })

  it('names a visible library with no runs at some scales or none', () => {
    const someScales = withCellOf(base, 'xstate', [3], () => null)
    const someScalesRows = componentCostRowsOf(someScales, technologies)
    expect(cellAt(rowOf('xstate', someScalesRows), 3)).toEqual({ scale: 3, kind: 'no-run' })
    expect(componentCostNotes(someScales, someScalesRows, technologies, nameOf)).toEqual([
      'The figure of XState fits scales 1, 2 and 4 only.',
      'XState has no runs at scale 3.',
    ])
    const none = withCellOf(base, 'xstate', [1, 2, 3, 4], () => null)
    const noneRows = componentCostRowsOf(none, technologies)
    expect(noneRows.map(({ technology }) => technology)).not.toContain('xstate')
    expect(componentCostNotes(none, noneRows, technologies, nameOf)).toEqual([
      'XState has no runs in this scenario.',
    ])
  })

  it('keeps bars and digits when the library filter hides a library', () => {
    const shown = technologies.filter((technology) => technology !== 'tanstack-query')
    const shownRows = componentCostRowsOf(base, shown)
    expect(shownRows.map(({ technology }) => technology)).not.toContain('tanstack-query')
    expect(format.kilobytes.text(largestFigureOf(base))).toBe('14.2 KB')
    expect(format.kilobytes.digits).toBe(1)
    expect(componentCostNotes(base, shownRows, shown, nameOf)).toEqual([])
  })
})
