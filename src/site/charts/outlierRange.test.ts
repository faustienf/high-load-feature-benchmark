import { describe, expect, it } from 'vitest'
import passJson from '../../../results/passes/legacy-poc/pass.json' with { type: 'json' }
import { detailsAtScale } from '../../analysis/detailsAtScale.ts'
import { buildStatsByScale } from '../../analysis/statsByScale.ts'
import { loadPass, technologiesOf } from '../../results/loadPass.ts'
import { buildPalette } from '../palette/palette.ts'
import { keyMetricsFor } from '../sections/keyMetrics/keyMetricDefinitions.ts'
import type { KeyMetricId } from '../sections/keyMetrics/keyMetricDefinitions.ts'
import { perSecondMetrics } from '../sections/perSecond/perSecondMetrics.ts'
import type { PerSecondMetricId } from '../sections/perSecond/perSecondMetrics.ts'
import { perSecondView } from '../sections/perSecond/perSecondView.ts'
import { axisRangeOf } from './axisRange.ts'
import type { ChartSeries, LineChartLook, ValueAxis } from './chartTypes.ts'
import { chartRangesOf, levelOf, outlierIndexes } from './outlierRange.ts'

const pass = loadPass(passJson)
const technologies = technologiesOf(pass)
const palette = buildPalette(technologies)

type Chart = {
  axis: ValueAxis
  series: ChartSeries[]
  look: LineChartLook
}

function scenarioAt(cpuSlowdown: number) {
  const entry = pass.scenarios.find(
    ({ scenario }) => scenario.userCount === 400 && scenario.cpuSlowdown === cpuSlowdown,
  )
  if (entry === undefined) throw new Error(`the legacy pass has no CPU ×${cpuSlowdown} scenario`)
  return entry
}

function keyMetricChart(cpu: number, id: KeyMetricId, shown = technologies): Chart {
  const grid = buildStatsByScale(scenarioAt(cpu).resultsByScale, technologies)
  const metric = keyMetricsFor(cpu, grid).find((candidate) => candidate.id === id)
  if (metric === undefined) throw new Error(`no ${id} key metric at CPU ×${cpu}`)
  const series = grid.rows
    .filter((row) => shown.includes(row.technology))
    .map((row) => ({
      style: palette.of(row.technology),
      points: row.byScale.map((stats) => (stats === null ? null : metric.read(stats))),
    }))
  return { axis: metric.axis, series, look: {} }
}

function perSecondChart(cpu: number, scale: number, id: PerSecondMetricId): Chart {
  const { scenario, resultsByScale } = scenarioAt(cpu)
  const runs = detailsAtScale(resultsByScale, scale, technologies).map(
    ({ technology, details }) => ({ technology, samples: details.samples }),
  )
  const metric = perSecondMetrics.find((candidate) => candidate.id === id)
  if (metric === undefined) throw new Error(`no ${id} per-second metric`)
  return {
    axis: metric.axis,
    series: perSecondView(runs, scenario, palette).seriesOf(metric.read),
    look: { hasWhiskers: false },
  }
}

function rangesOf({ axis, series, look }: Chart) {
  return chartRangesOf(axis, series, look)
}

function outliersOf(chart: Chart) {
  return rangesOf(chart).fitted?.outliers.map(({ style }) => style.technology) ?? []
}

const logMs: ValueAxis = { kind: 'log', unit: 'ms', minRange: 1 }

const count: ValueAxis = { kind: 'linear', unit: 'count', minRange: 10 }

function flat(technology: string, ...medians: number[]): ChartSeries {
  return {
    style: palette.of(technology),
    points: medians.map((median) => ({ median, min: median, max: median })),
  }
}

describe('outliers in the legacy pass', () => {
  it('fits UI latency at CPU ×1 to the six libraries under 10 ms and lets Redux Toolkit leave the top', () => {
    const chart = keyMetricChart(1, 'latency')
    const { full, fitted } = rangesOf(chart)
    expect(outliersOf(chart)).toEqual(['redux'])
    expect(full).toEqual(axisRangeOf(chart.axis, chart.series))
    expect(full.max).toBeGreaterThan(20_000)
    expect(fitted?.range.ticks).toEqual([3, 5, 10])
    expect(fitted?.range.max).toBeCloseTo(10 * 1.15)
    expect(fitted?.highest).toBeCloseTo(21_729, 0)
  })

  it('keeps Redux Toolkit in range on Event time at CPU ×1, where it is ×2.5 above TanStack Query', () => {
    expect(rangesOf(keyMetricChart(1, 'event')).fitted).toBeNull()
  })

  it('zooms nothing on Event time and UI latency at CPU ×4, where the libraries spread evenly', () => {
    expect(rangesOf(keyMetricChart(4, 'event')).fitted).toBeNull()
    expect(rangesOf(keyMetricChart(4, 'latency')).fitted).toBeNull()
  })

  it('fits per-second latency at CPU ×1 without Redux Toolkit from scale 2, where it falls behind for good', () => {
    const tops = [2, 3, 4].map((scale) => {
      const chart = perSecondChart(1, scale, 'latency')
      expect(outliersOf(chart)).toEqual(['redux'])
      return rangesOf(chart).fitted?.range.max ?? null
    })
    expect(tops.map((top) => (top === null ? null : Math.round(top)))).toEqual([36, 33, 29])
  })

  it('keeps per-second latency at CPU ×1 and scale 1 whole: Redux Toolkit is slower only in a few seconds', () => {
    const chart = perSecondChart(1, 1, 'latency')
    const redux = chart.series.find(({ style }) => style.technology === 'redux')
    expect(redux === undefined ? null : levelOf(redux, 'log')).toBeLessThan(40)
    expect(outlierIndexes(chart.axis.kind, chart.series)).toEqual([])
    expect(rangesOf(chart).fitted).toBeNull()
  })

  it('fits Events behind at CPU ×1 to a padded count axis once Redux Toolkit falls behind', () => {
    expect(rangesOf(perSecondChart(1, 1, 'behind')).fitted).toBeNull()
    const fitted = [2, 3, 4].map((scale) => rangesOf(perSecondChart(1, scale, 'behind')).fitted)
    expect(fitted.map((item) => item?.range)).toEqual([
      { min: 0, max: 16, ticks: [0, 8, 16] },
      { min: 0, max: 10, ticks: [0, 5, 10] },
      { min: 0, max: 12, ticks: [0, 6, 12] },
    ])
  })

  it('leaves per-second event time at scale 4 alone: the gap is ×5.3, but the rest already fill half the axis', () => {
    const chart = perSecondChart(1, 4, 'event')
    expect(outlierIndexes(chart.axis.kind, chart.series)).toHaveLength(1)
    expect(rangesOf(chart).fitted).toBeNull()
  })

  it('never zooms with only two libraries shown', () => {
    expect(rangesOf(keyMetricChart(1, 'latency', ['reatom', 'redux'])).fitted).toBeNull()
  })

  it('zooms with three libraries shown when one is far above', () => {
    expect(outliersOf(keyMetricChart(1, 'latency', ['reatom', 'jotai', 'redux']))).toEqual([
      'redux',
    ])
  })
})

describe('series level', () => {
  it('is the median of the medians, so a short spike does not lift it', () => {
    expect(levelOf(flat('a', 1, 2, 900), 'log')).toBe(2)
    expect(levelOf(flat('a', 3, 5, 900, 1000), 'linear')).toBe(452.5)
  })

  it('skips gaps, and values a log axis cannot show', () => {
    const series: ChartSeries = {
      style: palette.of('a'),
      points: [null, { median: 0, min: 0, max: 0 }, { median: 4, min: 4, max: 4 }],
    }
    expect(levelOf(series, 'log')).toBe(4)
    expect(levelOf(series, 'linear')).toBe(2)
    expect(levelOf({ style: palette.of('a'), points: [null] }, 'log')).toBeNull()
  })
})

describe('outlier rule', () => {
  it('takes the widest gap between levels and needs it to be ×5 or more', () => {
    const lower = [flat('a', 1), flat('b', 1.2), flat('c', 1.5)]
    expect(outlierIndexes('log', [...lower, flat('d', 8)])).toEqual([3])
    expect(outlierIndexes('log', [...lower, flat('d', 7)])).toEqual([])
    expect(outlierIndexes('linear', [flat('d', 8), ...lower])).toEqual([0])
  })

  it('only splits off a minority', () => {
    const half = [flat('a', 1), flat('b', 2), flat('c', 100), flat('d', 200)]
    expect(outlierIndexes('log', half)).toEqual([])
    const twoOfFive = [flat('a', 1), flat('b', 2), flat('c', 3), flat('d', 100), flat('e', 200)]
    expect(outlierIndexes('log', twoOfFive)).toEqual([3, 4])
  })

  it('does not zoom from the top when the widest gap sits under a majority', () => {
    const lowOne = [flat('a', 0.01), flat('b', 10), flat('c', 12), flat('d', 14), flat('e', 80)]
    expect(outlierIndexes('log', lowOne)).toEqual([])
  })

  it('sees nothing to split when the rest of a linear chart stays at zero', () => {
    expect(outlierIndexes('linear', [flat('a', 0), flat('b', 0), flat('c', 900)])).toEqual([])
  })

  it('keeps an even spread whole', () => {
    const even = [1, 3, 9, 27, 81].map((median, index) => flat(String(index), median))
    expect(rangesOf({ axis: logMs, series: even, look: {} }).fitted).toBeNull()
  })
})

describe('fitted range', () => {
  const outlierWithWhiskers: ChartSeries = {
    style: palette.of('redux'),
    points: [
      { median: 3, min: 0.5, max: 900 },
      { median: 400, min: 300, max: 5000 },
    ],
  }

  it('ignores the whiskers of outliers and keeps the whiskers of the rest', () => {
    const rest = [
      { style: palette.of('a'), points: [{ median: 2, min: 1.5, max: 4 }, null] },
      flat('b', 3, 3.5),
    ]
    const fitted = chartRangesOf(logMs, [...rest, outlierWithWhiskers]).fitted
    expect(fitted?.range.max).toBeCloseTo(4 * 1.15)
    expect(fitted?.range.min).toBeCloseTo(1.5 / 1.15)
    expect(fitted?.highest).toBe(400)
  })

  it('does not zoom when an outlier still sits inside the range of the rest for most of its points', () => {
    const rest = [
      { style: palette.of('a'), points: [{ median: 1, min: 1, max: 40 }, null, null] },
      flat('b', 1.2, 1.2, 1.2),
      flat('c', 1.5, 1.5, 1.5),
    ]
    const series = [...rest, flat('d', 8, 8, 9000)]
    expect(outlierIndexes('log', series)).toEqual([3])
    expect(chartRangesOf(logMs, series).fitted).toBeNull()
    const wellAbove = [...rest, flat('d', 80, 80, 9000)]
    expect(
      chartRangesOf(logMs, wellAbove).fitted?.outliers.map(({ style }) => style.technology),
    ).toEqual(['d'])
  })

  it('keeps outlier points that fall inside the rest, so lines only leave through the top', () => {
    const series = [flat('a', 5, 6), flat('b', 6, 7), flat('c', 1, 700)]
    expect(chartRangesOf(logMs, series, { hasWhiskers: false }).fitted?.range.min).toBeCloseTo(
      1 / 1.15,
    )
  })

  it('drops the minimum range of the full axis and keeps a reference line', () => {
    const series = [flat('a', 4, 5), flat('b', 5, 6), flat('c', 3000, 9000)]
    const latency: ValueAxis = { kind: 'log', unit: 'ms', minRange: 100 }
    expect(chartRangesOf(latency, series, { hasWhiskers: false }).fitted?.range.max).toBeCloseTo(
      6 * 1.15,
    )
    const withReference = chartRangesOf(latency, series, {
      hasWhiskers: false,
      referenceLine: { value: 2, label: 'two' },
    })
    expect(withReference.fitted?.range.min).toBeCloseTo(2 / 1.15)
  })

  it('pads a fitted linear axis and keeps its middle tick whole', () => {
    const series = [flat('a', 0, 10), flat('b', 2, 7), flat('c', 40, 9000)]
    expect(chartRangesOf(count, series, { hasWhiskers: false }).fitted?.range).toEqual({
      min: 0,
      max: 12,
      ticks: [0, 6, 12],
    })
  })
})
