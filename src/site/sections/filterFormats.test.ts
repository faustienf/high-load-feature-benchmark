import { describe, expect, it } from 'vitest'
import { detailsAtScale, largestDetailsScale } from '../../analysis/detailsAtScale.ts'
import { buildStatsByScale } from '../../analysis/statsByScale.ts'
import { migratedPass, passScenarioLike, technologies } from '../../analysis/testing/goldenCases.ts'
import { buildUserCountSweep, userCountSweepScale } from '../../analysis/userCountSweep.ts'
import { chartColumns } from '../charts/chartColumns.ts'
import type { ChartSeries } from '../charts/chartTypes.ts'
import { userCountSweepCpu } from '../data/scenarioChoice.ts'
import { buildPalette } from '../palette/palette.ts'
import { detailsColumnsAt } from './internals/internalsData.ts'
import { totalsView } from './internals/totalsMetrics.ts'
import { keyMetricChart, keyMetricsFor } from './keyMetrics/keyMetricDefinitions.ts'
import type { MetricChart } from './metricCharts/MetricCharts.tsx'
import { perSecondCharts } from './perSecond/perSecondView.ts'
import { scalingCharts } from './scaling/scalingMetrics.ts'
import { measuredUserCountMetrics, userCountChartOf } from './usersCount/userCountMetrics.ts'

const palette = buildPalette(technologies)
const { scenario, resultsByScale } = passScenarioLike({ userCount: 400, cpuSlowdown: 1 })
const grid = buildStatsByScale(resultsByScale, technologies)
const filters = (technology: string) => [technologies, [technology], technologies.slice(0, 2)]
const sweep = buildUserCountSweep(
  migratedPass.scenarios
    .filter((entry) => entry.scenario.cpuSlowdown === userCountSweepCpu)
    .map((entry) => ({ userCount: entry.scenario.userCount, results: entry.resultsByScale })),
  technologies,
)

function userCountCharts(shown: readonly string[]) {
  const rows = sweep.rows.filter((row) => shown.includes(row.technology))
  return measuredUserCountMetrics(sweep.rows).map((metric) =>
    userCountChartOf(metric, rows, sweep.rows, palette),
  )
}

function keyMetricCharts(shown: readonly string[]) {
  return keyMetricsFor(scenario.cpuSlowdown, grid).map((metric) =>
    keyMetricChart(metric, grid, shown, palette),
  )
}

function seriesTexts(chart: MetricChart, technology: string, categoryCount: number) {
  const columns = chartColumns(chart.passSeries, chart.axis.unit, categoryCount)
  const series = chart.series.find(
    (candidate: ChartSeries) => candidate.style.technology === technology,
  )
  return (series?.points ?? []).map((point, index) => {
    if (point === null) return null
    const text = columns(index).spread(point.median, point.min, point.max)
    return `${chart.id}: ${text.value} ${text.range ?? ''}`
  })
}

function textsUnder(
  chartsOf: (shown: readonly string[]) => readonly MetricChart[],
  technology: string,
  categoryCount: number,
) {
  return filters(technology).map((shown) =>
    shown.includes(technology)
      ? chartsOf(shown).flatMap((chart) => seriesTexts(chart, technology, categoryCount))
      : null,
  )
}

function expectSameWhereShown(texts: readonly (readonly (string | null)[] | null)[]) {
  const [everyLibrary, ...filtered] = texts
  expect(everyLibrary?.some((text) => text !== null)).toBe(true)
  for (const each of filtered) if (each !== null) expect(each).toEqual(everyLibrary)
}

describe('a library prints its numbers the same whichever libraries the filter hides', () => {
  it.each(technologies)('in Key metrics: %s', (technology) => {
    expectSameWhereShown(textsUnder(keyMetricCharts, technology, grid.scales.length))
  })

  it.each(technologies)('in User count: %s', (technology) => {
    expectSameWhereShown(textsUnder(userCountCharts, technology, sweep.userCounts.length))
  })

  it.each(technologies)('in Scaling: %s', (technology) => {
    const charts = (shown: readonly string[]) => scalingCharts(grid, shown, palette)
    expectSameWhereShown(textsUnder(charts, technology, grid.scales.length))
  })

  it.each(technologies)('in Per second: %s', (technology) => {
    const scale = largestDetailsScale(resultsByScale, technologies) ?? 1
    const passRuns = detailsAtScale(resultsByScale, scale, technologies).map(
      ({ technology: id, details }) => ({ technology: id, samples: details.samples }),
    )
    const texts = filters(technology).map((shown) => {
      if (!shown.includes(technology)) return null
      const { view, charts } = perSecondCharts(passRuns, shown, scenario, palette)
      const scheduled = view.lastScheduledIndex + 1
      return charts.flatMap((chart) =>
        seriesTexts(chart, technology, view.categories.length).slice(0, scheduled),
      )
    })
    expectSameWhereShown(texts)
  })

  it.each(technologies)('in Totals: %s', (technology) => {
    const scale = largestDetailsScale(resultsByScale, technologies) ?? 1
    const { metrics, reader } = totalsView(detailsColumnsAt(resultsByScale, scale, technologies))
    const texts = filters(technology).map((shown) => {
      const column = detailsColumnsAt(resultsByScale, scale, shown).find(
        (candidate) => candidate.technology === technology,
      )
      return column === undefined ? null : metrics.map((metric) => reader(metric, column).text)
    })
    expectSameWhereShown(texts)
  })
})

describe('a cell that User count shares with Key metrics', () => {
  it('prints its load, event time and mount time the same in both', () => {
    const userCountIndex = sweep.userCounts.indexOf(scenario.userCount)
    const scaleIndex = grid.scales.indexOf(userCountSweepScale)
    expect([scenario.cpuSlowdown, userCountIndex >= 0, scaleIndex >= 0]).toEqual([
      userCountSweepCpu,
      true,
      true,
    ])
    const textsAt = (charts: readonly MetricChart[], index: number, count: number) =>
      charts.flatMap((chart) =>
        technologies.map((technology) => seriesTexts(chart, technology, count)[index] ?? null),
      )
    const sharedIds = ['load', 'event', 'mount']
    const shared = (charts: readonly MetricChart[]) =>
      charts.filter((chart) => sharedIds.includes(chart.id))
    const keyTexts = textsAt(shared(keyMetricCharts(technologies)), scaleIndex, grid.scales.length)
    const userCountTexts = textsAt(
      shared(userCountCharts(technologies)),
      userCountIndex,
      sweep.userCounts.length,
    )
    expect(keyTexts.filter((text) => text !== null)).toHaveLength(
      sharedIds.length * technologies.length,
    )
    expect(userCountTexts).toEqual(keyTexts)
  })
})
