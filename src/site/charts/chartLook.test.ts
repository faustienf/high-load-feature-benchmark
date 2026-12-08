import { beforeAll, describe, expect, it, vi } from 'vitest'
import { buildPalette } from '../palette/palette.ts'
import { axisRangeOf, rangeExtrasOf } from './axisRange.ts'
import {
  catchingUpFrom,
  scaleCategories,
  secondCategories,
  secondTickStep,
  userCountCategories,
} from './categories.ts'
import { buildLineData, buildLineOptions, fittingTickOf } from './chartConfig.ts'
import type { ChartColors } from './chartTheme.ts'
import type { ChartSeries, LineChartLook, ValueAxis } from './chartTypes.ts'

const palette = buildPalette(['reatom', 'redux'])

const colors: ChartColors = {
  text: 'rgb(1, 1, 1)',
  grid: 'rgb(2, 2, 2)',
  cursor: 'rgb(3, 3, 3)',
  surface: 'rgb(4, 4, 4)',
  band: 'rgb(5, 5, 5)',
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
  it('names scales and user counts the same way on the axis, in the readout and for screen readers', () => {
    expect(scaleCategories([1])).toEqual([
      {
        tick: ['Scale 1', '6.5K subs'],
        compactTick: ['Scale 1', '6.5K'],
        label: 'Scale 1 · 6.5K subs',
        title: expect.any(String),
      },
    ])
    expect(userCountCategories([100, 1600])).toEqual([
      { tick: ['100 users'], compactTick: ['100'], label: '100 users', title: '100 users' },
      { tick: ['1,600 users'], compactTick: ['1,600'], label: '1,600 users', title: '1,600 users' },
    ])
  })

  it('drops the unit from every tick once two neighbouring full ticks come closer than 6 px', () => {
    const sixPxPerCharacter = (line: string) => line.length * 6
    const scales = scaleCategories([1, 2, 3, 4])
    const roomy = fittingTickOf(scales, 60, sixPxPerCharacter)
    expect(scales.map(roomy)).toEqual([
      ['Scale 1', '6.5K subs'],
      ['Scale 2', '13K subs'],
      ['Scale 3', '19.5K subs'],
      ['Scale 4', '26K subs'],
    ])
    const narrow = fittingTickOf(scales, 59, sixPxPerCharacter)
    expect(scales.map(narrow)).toEqual([
      ['Scale 1', '6.5K'],
      ['Scale 2', '13K'],
      ['Scale 3', '19.5K'],
      ['Scale 4', '26K'],
    ])
    const seconds = secondCategories(10, { scheduleSeconds: 30 })
    expect(seconds.map(fittingTickOf(seconds, 4, sixPxPerCharacter))[1]).toEqual(['2 s'])
  })

  it('labels at most five seconds on the axis and keeps every second in the readout', () => {
    expect([10, 30, 35, 120].map(secondTickStep)).toEqual([2, 10, 10, 30])
    const seconds = secondCategories(33, { scheduleSeconds: 30, rateAt: (second) => second * 10 })
    expect(seconds.filter((second) => second.tick.length > 0).map((second) => second.tick)).toEqual(
      [['10 s'], ['20 s'], ['30 s']],
    )
    expect(seconds[11]).toEqual({
      tick: [],
      label: '12 s · 120 events/s',
      title: 'Second 12, 120 score events per second',
    })
    expect(seconds[31]?.label).toBe('32 s · catching up')
    expect(secondCategories(2, { scheduleSeconds: 30 })[0]?.label).toBe('1 s')
  })

  it('finds where the catching-up seconds start', () => {
    expect(catchingUpFrom(33, 30)).toBe(30)
    expect(catchingUpFrom(30, 30)).toBeUndefined()
  })

  it('leaves unlabeled seconds blank on the axis', () => {
    const data = buildLineData(secondCategories(10, { scheduleSeconds: 30 }), series, colors)
    expect(data.labels?.slice(0, 3)).toEqual([[], ['2 s'], []])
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

  it('shades a trailing range and keeps every line solid', () => {
    const [dataset] = buildLineData(scaleCategories([1, 2, 3]), series, colors, {
      shadedFrom: 2,
    }).datasets
    expect(dataset?.segment).toBeUndefined()
    expect(dataset?.borderDash).toBeUndefined()
    expect(optionsFor(msLog, { shadedFrom: 2 }).plugins?.benchTrailingBand).toEqual({
      from: 2,
      color: colors.band,
    })
  })

  it('hands the surface color to the off-scale cues', () => {
    expect(optionsFor(msLog, {}).plugins?.benchOffScale).toEqual({ outline: colors.surface })
  })

  it('marks only the selected point on request', () => {
    const [marked] = buildLineData(scaleCategories([1]), series, colors).datasets
    expect(marked).toMatchObject({ pointRadius: 4, pointHoverRadius: 6 })
    const [quiet] = buildLineData(scaleCategories([1]), series, colors, {
      marksSelectedOnly: true,
    }).datasets
    expect(quiet).toMatchObject({ pointRadius: 0, pointHoverRadius: 4 })
  })

  it('builds log and linear value axes on the same 1-2-5 ticks', () => {
    expect(optionsFor(msLog, {}).scales?.y?.type).toBe('logarithmic')
    expect(optionsFor(growth, {}).scales?.y?.type).toBe('linear')
    expect(axisRangeOf(growth, series, rangeExtrasOf({ hasWhiskers: false })).ticks).toEqual([
      0, 2, 4,
    ])
  })
})
