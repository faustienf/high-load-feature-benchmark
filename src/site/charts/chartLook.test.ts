import { beforeAll, describe, expect, it, vi } from 'vitest'
import { buildPalette } from '../palette/palette.ts'
import { axisRangeOf, rangeExtrasOf } from './axisRange.ts'
import { scaleCategories } from './categories.ts'
import { buildLineData, buildLineOptions, fittingTickOf } from './chartConfig.ts'
import type { ChartColors } from './chartTheme.ts'
import type { ChartSeries, LineChartLook, ValueAxis } from './chartTypes.ts'

const palette = buildPalette(['reatom', 'redux'])

const colors: ChartColors = {
  text: 'rgb(1, 1, 1)',
  grid: 'rgb(2, 2, 2)',
  cursor: 'rgb(3, 3, 3)',
  surface: 'rgb(4, 4, 4)',
}

const growth: ValueAxis = { kind: 'linear', unit: '×', minRange: 2 }

const msLog: ValueAxis = { kind: 'log', unit: 'ms', minRange: 1 }

const series: ChartSeries[] = [
  {
    style: palette.of('reatom'),
    points: [
      { median: 2, min: 1, max: 9 },
      { median: 3, min: 2, max: 4 },
      { median: 4, min: 4, max: 4 },
    ],
  },
]

beforeAll(() => {
  vi.stubGlobal('window', { devicePixelRatio: 2 })
  return () => vi.unstubAllGlobals()
})

function optionsFor(axis: ValueAxis, look: LineChartLook) {
  return buildLineOptions({
    axis,
    categories: scaleCategories([1, 2, 3]),
    range: axisRangeOf(axis, series, rangeExtrasOf(look)),
    colors,
    look,
    onIndex: () => undefined,
  })
}

describe('x categories', () => {
  it('names scales the same way on the axis, in the readout and for screen readers', () => {
    expect(scaleCategories([1])).toEqual([
      {
        tick: ['Scale 1', '6.5K subs'],
        compactTick: ['S1', '6.5K'],
        label: 'Scale 1 · 6.5K subs',
        title: 'Scale 1 · 6.5K subscriptions',
      },
    ])
  })

  it('drops the unit from every tick once two neighboring full ticks come closer than 14 px', () => {
    const sixPxPerCharacter = (line: string) => line.length * 6
    const scales = scaleCategories([1, 2, 3, 4])
    const roomy = fittingTickOf(scales, 68, sixPxPerCharacter)
    expect(scales.map(roomy)).toEqual([
      ['Scale 1', '6.5K subs'],
      ['Scale 2', '13K subs'],
      ['Scale 3', '19.5K subs'],
      ['Scale 4', '26K subs'],
    ])
    const narrow = fittingTickOf(scales, 67, sixPxPerCharacter)
    expect(scales.map(narrow)).toEqual([
      ['S1', '6.5K'],
      ['S2', '13K'],
      ['S3', '19.5K'],
      ['S4', '26K'],
    ])
  })

  it('keeps the full tick of a category without a compact one, however narrow the slot', () => {
    const sixPxPerCharacter = (line: string) => line.length * 6
    const scales = scaleCategories([1, 2])
    const fullOnly = scales.map(({ tick, label, title }) => ({ tick, label, title }))
    expect(fullOnly.map(fittingTickOf(fullOnly, 4, sixPxPerCharacter))).toEqual([
      ['Scale 1', '6.5K subs'],
      ['Scale 2', '13K subs'],
    ])
  })
})

describe('chart look', () => {
  it('draws whiskers by default and drops them, with their range, on request', () => {
    const [withWhiskers] = buildLineData(scaleCategories([1, 2, 3]), series, colors).datasets
    expect(withWhiskers?.data[0]).toEqual({ x: 0, y: 2, min: 1, max: 9 })
    const plain = buildLineData(scaleCategories([1, 2, 3]), series, colors, { hasWhiskers: false })
    expect(plain.datasets[0]?.data[0]).toEqual({ x: 0, y: 2, min: null, max: null })
    expect(axisRangeOf(msLog, series).max).toBeCloseTo(9 * 1.15)
    expect(axisRangeOf(msLog, series, rangeExtrasOf({ hasWhiskers: false })).max).toBeCloseTo(
      4 * 1.15,
    )
  })

  it('keeps a reference line inside the axis and hands it to the plugin', () => {
    const look: LineChartLook = { hasWhiskers: false, referenceLine: { value: 1, label: '×1' } }
    const lowSeries: ChartSeries[] = [
      { style: palette.of('redux'), points: [{ median: 3, min: 3, max: 3 }] },
    ]
    expect(axisRangeOf(msLog, lowSeries, rangeExtrasOf(look)).min).toBeLessThan(1)
    expect(optionsFor(growth, look).plugins?.benchReference).toMatchObject({
      value: 1,
      label: '×1',
      lineColor: colors.cursor,
    })
    expect(optionsFor(growth, {}).plugins?.benchReference?.value).toBeNull()
  })

  it('keeps every line solid whatever the look', () => {
    const looks: LineChartLook[] = [
      {},
      { hasWhiskers: false, referenceLine: { value: 1, label: '×1' } },
      { limitLines: { lines: [{ value: 3, label: '×2' }], summary: 'Limit at 3' } },
    ]
    for (const look of looks) {
      const [dataset] = buildLineData(scaleCategories([1, 2, 3]), series, colors, look).datasets
      expect(dataset?.segment).toBeUndefined()
      expect(dataset?.borderDash).toBeUndefined()
    }
  })

  it('hands the surface color to the off-scale cues', () => {
    expect(optionsFor(msLog, {}).plugins?.benchOffScale).toEqual({ outline: colors.surface })
  })

  it('marks every point and draws the selected one larger', () => {
    const [marked] = buildLineData(scaleCategories([1]), series, colors).datasets
    expect(marked).toMatchObject({ pointRadius: 4, pointHoverRadius: 6 })
  })

  it('builds log and linear value axes on the same 1-2-5 ticks', () => {
    expect(optionsFor(msLog, {}).scales?.y?.type).toBe('logarithmic')
    expect(optionsFor(growth, {}).scales?.y?.type).toBe('linear')
    expect(axisRangeOf(growth, series, rangeExtrasOf({ hasWhiskers: false })).ticks).toEqual([
      0, 2, 4,
    ])
  })
})
