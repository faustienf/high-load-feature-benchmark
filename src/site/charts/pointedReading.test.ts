import { describe, expect, it } from 'vitest'
import type { Spread } from '../../analysis/spread.ts'
import { alignedFormatter } from '../format/alignedFormat.ts'
import { buildPalette } from '../palette/palette.ts'
import { axisRangeOf } from './axisRange.ts'
import { scaleCategories } from './categories.ts'
import type { ChartSeries, ValueAxis } from './chartTypes.ts'
import { dotRowsOf } from './dotLayout.ts'
import { pointedLevelTexts, pointedReadingOf } from './pointedReading.ts'
import type { PointedDot } from './pointedReading.ts'
import { shownValueText } from './shownValueText.ts'

const palette = buildPalette(['reatom', 'redux'])
const rows = 40
const msLog: ValueAxis = { kind: 'log', unit: 'ms', minRange: 1 }
const percent: ValueAxis = { kind: 'linear', unit: '%', minRange: 100 }
const ranges = {
  log: { min: 1, max: 10_000, ticks: [] },
  linear: { min: 0, max: 100, ticks: [] },
}
const exact = () => (value: number) => `${value} read`

function seriesOf(points: readonly (Spread | null)[]): ChartSeries[] {
  return [
    { style: palette.of('reatom'), points },
    { style: palette.of('redux'), points: points.map(() => null) },
  ]
}

function readingOf(axis: ValueAxis, spread: Spread | null, dot: Partial<PointedDot> = {}) {
  return pointedReadingOf({
    dot: { group: 0, index: 0, row: 1, ...dot },
    axis,
    range: ranges[axis.kind],
    rows,
    categories: scaleCategories([1, 2]),
    series: seriesOf([spread, null]),
    valueTextAt: exact,
  })
}

const plotRows = [27, 33, 40, 46, 51]

function numberIn(level: string) {
  const number = Number(level.replace(/[^\d.]/g, ''))
  return level.endsWith(' s') ? number * 1000 : number
}

function levelsUp(axis: ValueAxis, spread: Spread, rowCount: number) {
  const series = seriesOf([spread, null])
  const range = axisRangeOf(axis, series)
  const shown = [spread.median, spread.max]
  const valueText = shownValueText(alignedFormatter(shown, 'ms'), shown, 'ms')
  const levels = Array.from({ length: rowCount }, (_, step) =>
    pointedReadingOf({
      dot: { group: 0, index: 0, row: step + 1 },
      axis,
      range,
      rows: rowCount,
      categories: scaleCategories([1, 2]),
      series,
      valueTextAt: () => valueText,
    }),
  ).map((reading) => reading?.level ?? '')
  const longest = Math.max(
    ...pointedLevelTexts(axis, range, series, () => valueText).map((text) => text.length),
  )
  return { levels, longest }
}

describe('pointedReadingOf', () => {
  const spread = { median: 13, min: 12, max: 575 }
  const medianRow = dotRowsOf(spread.median, 'log', ranges.log, rows)
  const highestRow = dotRowsOf(spread.max, 'log', ranges.log, rows)

  it('names the column and gives both its exact values at any height', () => {
    for (const row of [1, medianRow, highestRow, rows]) {
      expect(readingOf(msLog, spread, { row })).toMatchObject({
        style: palette.of('reatom'),
        scale: 'Scale 1',
        median: '13 read',
        highest: '575 read',
        highestRow,
      })
    }
  })

  it('reads the exact value at the top dot and at the top ring, a rounded step elsewhere', () => {
    expect(readingOf(msLog, spread, { row: medianRow })).toMatchObject({
      level: '13 read',
      mark: 'filled',
    })
    expect(readingOf(msLog, spread, { row: highestRow })).toMatchObject({
      level: '575 read',
      mark: 'ring',
    })
    expect(readingOf(msLog, spread, { row: 1 })).toMatchObject({ level: '≈1.3 ms', mark: 'filled' })
    expect(readingOf(msLog, spread, { row: 20 })).toMatchObject({ level: '≈100 ms', mark: 'ring' })
    expect(readingOf(msLog, spread, { row: 35 })).toMatchObject({ level: '≈3.2 s', mark: 'small' })
  })

  it('leaves out a highest run that prints like the median', () => {
    expect(readingOf(percent, { median: 40, min: 40, max: 40 })).toMatchObject({
      median: '40 read',
      highest: null,
    })
  })

  it('reads zero as zero at the lowest row', () => {
    expect(readingOf(percent, { median: 0, min: 0, max: 0 })).toMatchObject({
      level: '0 read',
      mark: 'small',
      median: '0 read',
    })
  })

  it('keeps the level of a column with no reading', () => {
    expect(readingOf(percent, null, { row: 20 })).toMatchObject({
      level: '≈50%',
      mark: 'small',
      highestRow: 0,
      median: null,
      highest: null,
    })
  })

  it('stays inside a plot that got lower and gives nothing for a library that left', () => {
    expect(readingOf(percent, null, { row: rows + 9 })?.row).toBe(rows)
    expect(readingOf(percent, null, { group: 2 })).toBeNull()
    expect(readingOf(percent, null, { index: 2 })).toBeNull()
  })
})

describe('levels from the lowest row up', () => {
  it('stay in milliseconds under a second in a column that prints seconds', () => {
    const inSeconds = (value: number) => `${(value / 1000).toFixed(1)} s`
    const range = { min: 80, max: 1400, ticks: [] }
    const levels = Array.from({ length: rows }, (_, step) =>
      pointedReadingOf({
        dot: { group: 0, index: 0, row: step + 1 },
        axis: msLog,
        range,
        rows,
        categories: scaleCategories([1]),
        series: seriesOf([null]),
        valueTextAt: () => inSeconds,
      }),
    ).map((reading) => reading?.level ?? '')
    expect(levels.filter((level) => level.startsWith('≈0.'))).toEqual([])
    const numbers = levels.map(numberIn)
    expect(numbers).toEqual(numbers.toSorted((one, other) => one - other))
  })

  const medians = Array.from({ length: 120 }, (_, step) => 0.3 * 1.09 ** step)
  const spreads = medians.flatMap((median) =>
    [1.02, 1.11, 1.6, 8].map((spread) => ({ median, min: median, max: median * spread })),
  )

  it('never read lower than the dot below, on wide axes and on narrow ones', () => {
    const drops = spreads.flatMap((spread) =>
      plotRows.flatMap((rowCount) => {
        const { levels } = levelsUp(msLog, spread, rowCount)
        return levels.flatMap((level, step) => {
          const below = levels[step - 1]
          return below !== undefined && numberIn(level) < numberIn(below)
            ? [`${below} under ${level}`]
            : []
        })
      }),
    )
    expect(drops).toEqual([])
  })

  it('all fit the widest text the axis makes room for', () => {
    for (const spread of spreads) {
      for (const rowCount of plotRows) {
        const { levels, longest } = levelsUp(msLog, spread, rowCount)
        expect(Math.max(...levels.map((level) => level.length))).toBeLessThanOrEqual(longest)
      }
    }
  })
})

describe('pointedLevelTexts', () => {
  it('holds a text as long as any level the pointer can reach', () => {
    const spread = { median: 13, min: 12, max: 575 }
    const texts = pointedLevelTexts(msLog, ranges.log, seriesOf([spread, null]), exact)
    const longest = Math.max(...texts.map((text) => text.length))
    for (let row = 1; row <= rows; row += 1) {
      expect(readingOf(msLog, spread, { row })?.level.length).toBeLessThanOrEqual(longest)
    }
    expect(texts).toContain('575 read')
  })
})
