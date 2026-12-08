import { describe, expect, it } from 'vitest'
import { buildPalette } from '../palette/palette.ts'
import { buildLineData } from './chartConfig.ts'
import { chartColumns } from './chartColumns.ts'
import { indexAfterKey } from './chartKeys.ts'
import { clampToAxis, dodgeOffset } from './chartPlugins.ts'
import type { ChartColors } from './chartTheme.ts'
import type { ChartCategory, ChartSeries, ValueAxis } from './chartTypes.ts'
import { describeLineChart } from './describeChart.ts'

const palette = buildPalette([
  'reatom',
  'redux',
  'jotai',
  'nanostores',
  'zustand',
  'xstate',
  'tanstack-query',
  'reference',
])

const colors: ChartColors = {
  text: 'rgb(1, 1, 1)',
  grid: 'rgb(2, 2, 2)',
  cursor: 'rgb(3, 3, 3)',
  surface: 'rgb(4, 4, 4)',
  band: 'rgb(5, 5, 5)',
}

const categories: ChartCategory[] = [
  { tick: ['Scale 1', '6.5K subs'], label: 'Scale 1', title: 'Scale 1 · 6.5K subscriptions' },
  { tick: ['Scale 2', '13K subs'], label: 'Scale 2', title: 'Scale 2 · 13K subscriptions' },
]

const msLog: ValueAxis = { kind: 'log', unit: 'ms', minRange: 1 }

function seriesOf(technology: string, points: ChartSeries['points']): ChartSeries {
  return { style: palette.of(technology), points }
}

describe('buildLineData', () => {
  const data = buildLineData(
    categories,
    [
      seriesOf('reatom', [{ median: 1, min: 0.8, max: 1.2 }, null]),
      seriesOf('zustand', [null, { median: 2, min: 2, max: 2 }]),
      seriesOf('reference', [{ median: 3, min: 3, max: 4 }, null]),
    ],
    colors,
  )

  it('keys every dataset by its technology, in the order given', () => {
    expect(data.datasets.map((dataset) => dataset.label)).toEqual([
      'reatom',
      'zustand',
      'reference',
    ])
    expect(data.labels).toEqual([
      ['Scale 1', '6.5K subs'],
      ['Scale 2', '13K subs'],
    ])
  })

  it('keeps gaps as null points and carries the spread for the whiskers', () => {
    expect(data.datasets[0]?.data).toEqual([
      { x: 0, y: 1, min: 0.8, max: 1.2 },
      { x: 1, y: null, min: null, max: null },
    ])
  })

  it('draws each series with its palette slot', () => {
    const [reatom, zustand, reference] = data.datasets
    expect(reatom).toMatchObject({
      borderColor: '#3987e5',
      pointStyle: 'circle',
      pointBackgroundColor: '#3987e5',
      pointBorderColor: colors.surface,
    })
    expect(zustand).toMatchObject({ pointStyle: 'star' })
    expect(data.datasets.every((dataset) => dataset.borderDash === undefined)).toBe(true)
    expect(zustand?.pointBorderColor).toBe(zustand?.borderColor)
    expect(reference).toMatchObject({ pointStyle: 'cross', pointBorderColor: '#e66767' })
  })
})

describe('whisker geometry', () => {
  it('clamps values a log axis cannot place to its bottom', () => {
    const log = { type: 'logarithmic', min: 0.5, max: 10 } as const
    expect(clampToAxis(0, log)).toBe(0.5)
    expect(clampToAxis(-3, log)).toBe(0.5)
    expect(clampToAxis(40, log)).toBe(10)
    expect(clampToAxis(-3, { type: 'linear', min: 0, max: 100 })).toBe(0)
  })

  it('fans whiskers out symmetrically around the point', () => {
    expect([0, 1, 2].map((position) => dodgeOffset(position, 3))).toEqual([-2.5, 0, 2.5])
    expect(dodgeOffset(0, 1)).toBe(0)
  })
})

describe('indexAfterKey', () => {
  it('moves one point with the arrow keys and stops at the ends', () => {
    expect(indexAfterKey('ArrowLeft', 2, 4)).toBe(1)
    expect(indexAfterKey('ArrowRight', 3, 4)).toBe(3)
    expect(indexAfterKey('ArrowLeft', 0, 4)).toBe(0)
    expect(indexAfterKey('Home', 2, 4)).toBe(0)
    expect(indexAfterKey('End', 0, 4)).toBe(3)
  })

  it('ignores other keys and empty charts', () => {
    expect(indexAfterKey('Enter', 1, 4)).toBeNull()
    expect(indexAfterKey('ArrowRight', 0, 0)).toBeNull()
  })
})

describe('describeLineChart', () => {
  it('names the lowest and highest library at the last point with data, in the readout format', () => {
    const series = [
      seriesOf('reatom', [
        { median: 1, min: 1, max: 1 },
        { median: 0.7, min: 0.7, max: 0.7 },
      ]),
      seriesOf('redux', [
        { median: 2, min: 2, max: 2 },
        { median: 6.27, min: 6, max: 7 },
      ]),
      seriesOf('jotai', [{ median: 3, min: 3, max: 3 }, null]),
    ]
    const columns = chartColumns(series, msLog.unit, categories.length)
    const text = describeLineChart('Event time', msLog, categories, series, columns)
    expect(text).toBe(
      'Event time, in milliseconds, logarithmic axis, 3 libraries. Scale 2 · 13K subscriptions: lowest Reatom 0.70 ms, highest Redux Toolkit 6.27 ms. Use the arrow keys to move between points.',
    )
  })

  it('says when there is nothing to describe', () => {
    const percent: ValueAxis = { kind: 'linear', unit: '%', minRange: 100 }
    const columns = chartColumns([], percent.unit, categories.length)
    expect(describeLineChart('Load', percent, categories, [], columns)).toBe(
      'Load, in percent, 0 libraries. No data.',
    )
  })
})
