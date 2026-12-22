import { describe, expect, it } from 'vitest'
import { buildScoreboard } from '../../analysis/scoreboard.ts'
import { scoringRules } from '../../analysis/scoringRules.ts'
import type { CurrentFactor } from '../../analysis/scoringRules.ts'
import { buildStatsByScale } from '../../analysis/statsByScale.ts'
import { migratedPass, passScenarioLike, technologies } from '../../analysis/testing/goldenCases.ts'
import { buildUserCountSweep, userCountSweepScale } from '../../analysis/userCountSweep.ts'
import { chartColumns } from '../charts/chartColumns.ts'
import type { ChartSeries } from '../charts/chartTypes.ts'
import { changeRatioFormatOf } from '../data/recomputeSummaries.ts'
import { userCountSweepCpu } from '../data/scenarioChoice.ts'
import { lostText } from '../format/numberText.ts'
import { buildPalette } from '../palette/palette.ts'
import {
  detailsByScale,
  everyColumnOf,
  everySummaryOf,
  technologiesWithDetails,
} from './blocks/scaleDetails.ts'
import { lostShareOf } from './heatmap/lostShare.ts'
import {
  featureEventColumnsOf,
  featureEventRowsOf,
  readingText,
} from './internals/featureEvents.ts'
import { longestWaitColumn, waitRowsOf } from './internals/longestWait.ts'
import { keyMetricChart, keyMetricsFor } from './keyMetrics/keyMetricDefinitions.tsx'
import { componentCostRowsOf, memoryFormatOf, signedNumberText } from './memory/memoryCosts.ts'
import { cellDeviationTexts, figureValue } from './memory/memoryText.ts'
import type { ChartView, MetricChart } from './metricCharts/MetricCharts.tsx'
import {
  changeSummaryOf,
  derivedValuesOf,
  extraPerEventText,
  libraryRecomputeRows,
} from './recomputes/recomputesText.ts'
import type { ChangeSummary } from './recomputes/recomputesText.ts'
import {
  eventColumnsOf,
  eventRowsOf,
  eventTimeText,
  growthFormatOf,
} from './userScaling/eventTimeByUsers.ts'
import { loadBlockOf, loadValueText } from './userScaling/loadByUsers.ts'

type Texts = readonly (string | null)[]

type TextsOf = (shown: readonly string[], technology: string) => Texts

const palette = buildPalette(technologies)
const { scenario, resultsByScale } = passScenarioLike({ userCount: 400, cpuSlowdown: 1 })
const grid = buildStatsByScale(resultsByScale, technologies)
const measured = detailsByScale(resultsByScale, grid.scales, technologies)
const filters = (technology: string) => [technologies, [technology], technologies.slice(0, 2)]
const sweepScenarios = migratedPass.scenarios.filter(
  (entry) => entry.scenario.cpuSlowdown === userCountSweepCpu,
)
const sweep = buildUserCountSweep(
  sweepScenarios.map((entry) => ({
    userCount: entry.scenario.userCount,
    results: entry.resultsByScale,
  })),
  technologies,
)

function keyMetricCharts(shown: readonly string[]) {
  return keyMetricsFor(grid).map((metric) => keyMetricChart(metric, grid, shown, palette))
}

function viewsOf(chart: MetricChart): ChartView[] {
  return chart.growth === undefined ? [chart] : [chart, chart.growth]
}

function seriesOf(view: ChartView, technology: string) {
  return view.series.find((candidate: ChartSeries) => candidate.style.technology === technology)
}

function seriesTexts(view: ChartView, technology: string): Texts {
  const columns = chartColumns(view.passSeries, view.axis.unit, grid.scales.length)
  return (seriesOf(view, technology)?.points ?? []).map((point, index) => {
    if (point === null) return null
    const text = columns(index).spread(point.median, point.min, point.max)
    return `${view.title}: ${text.value} ${text.range ?? ''}`
  })
}

const keyMetricTexts: TextsOf = (shown, technology) =>
  keyMetricCharts(shown).flatMap((chart) =>
    viewsOf(chart).flatMap((view) => seriesTexts(view, technology)),
  )

const userScalingTexts: TextsOf = (shown, technology) => {
  const eventColumns = eventColumnsOf(sweep)
  const growthFormat = growthFormatOf(sweep)
  const eventRow = eventRowsOf(sweep, shown).find((row) => row.technology === technology)
  const load = loadBlockOf(sweep, shown)
  const loadRow = load.rows.find((row) => row.technology === technology)
  const eventTexts =
    eventRow === undefined
      ? []
      : [
          ...sweep.userCounts.map((_, index) => eventTimeText(eventRow, index, eventColumns)),
          eventRow.growth === null ? null : growthFormat(eventRow.growth),
        ]
  const loadTexts = (loadRow?.cells ?? []).flatMap((cell) => [
    loadValueText(cell, load.column),
    cell.lostPercent === null ? null : lostText(cell.lostPercent),
    cell.latencyMs === null ? null : load.latencyColumn.value(cell.latencyMs),
  ])
  return [...eventTexts, ...loadTexts]
}

const memoryTexts: TextsOf = (shown, technology) => {
  const format = memoryFormatOf(grid)
  const row = componentCostRowsOf(grid, shown).find((each) => each.technology === technology)
  if (row === undefined) return []
  return [
    figureValue(row, format).text,
    ...row.cells.flatMap((cell) => [
      cell.kind === 'reading' ? format.megabytes.text(cell.megabytes) : cell.kind,
      ...cellDeviationTexts(cell, format),
    ]),
    ...row.steps.map((step) =>
      signedNumberText(step.kilobytesPerComponent, format.kilobytes.digits),
    ),
  ]
}

function changeTexts({ mark, changes }: ChangeSummary) {
  return [mark?.text ?? null, ...changes.map((change) => change.mark?.text ?? null)]
}

const recomputeTexts: TextsOf = (shown, technology) => {
  const ratioText = changeRatioFormatOf(everySummaryOf(measured))
  const shownRuns = detailsByScale(resultsByScale, grid.scales, shown)
  const row = libraryRecomputeRows(
    shownRuns,
    grid.scales,
    technologiesWithDetails(shownRuns, shown),
  ).find((each) => each.technology === technology)
  if (row === undefined) return []
  const { differing, matching } = derivedValuesOf(row, ratioText)
  return [
    extraPerEventText(row.extra),
    ...changeTexts(changeSummaryOf(row, ratioText)),
    ...differing.flatMap(({ row: value, change }) => [
      value.label,
      extraPerEventText(value.extra),
      ...changeTexts(change),
    ]),
    ...matching.map((value) => value.label),
  ]
}

const internalsTexts: TextsOf = (shown, technology) => {
  const columnAt = featureEventColumnsOf(grid)
  const featureEvents = featureEventRowsOf(grid, shown).find((row) => row.technology === technology)
  const waitColumn = longestWaitColumn(everyColumnOf(measured))
  const shownRuns = detailsByScale(resultsByScale, grid.scales, shown)
  const waits = waitRowsOf(shownRuns, grid.scales, shown).find(
    (row) => row.technology === technology,
  )
  return [
    ...(featureEvents?.cells ?? []).flatMap(({ scale, feature, board }) => [
      readingText(feature, columnAt(scale)),
      readingText(board, columnAt(scale)),
    ]),
    ...(waits?.runs ?? []).map(({ summary }) =>
      summary === null ? null : waitColumn.value(summary.maxLagMs),
    ),
  ]
}

function textsUnder(textsOf: TextsOf, technology: string) {
  return filters(technology).map((shown) =>
    shown.includes(technology) ? textsOf(shown, technology) : null,
  )
}

function expectSameWhereShown(texts: readonly (Texts | null)[]) {
  const [everyLibrary, ...filtered] = texts
  expect(everyLibrary?.some((text) => text !== null)).toBe(true)
  for (const each of filtered) if (each !== null) expect(each).toEqual(everyLibrary)
}

describe('a library prints its numbers the same whichever libraries the library filter hides', () => {
  it.each(technologies)('in Key metrics: %s', (technology) => {
    expectSameWhereShown(textsUnder(keyMetricTexts, technology))
  })

  it.each(technologies)('in User scaling: %s', (technology) => {
    expectSameWhereShown(textsUnder(userScalingTexts, technology))
  })

  it.each(technologies)('in Memory: %s', (technology) => {
    expectSameWhereShown(textsUnder(memoryTexts, technology))
  })

  it.each(technologies)('in Recomputes: %s', (technology) => {
    expectSameWhereShown(textsUnder(recomputeTexts, technology))
  })

  it.each(technologies)('in Internals: %s', (technology) => {
    expectSameWhereShown(textsUnder(internalsTexts, technology))
  })
})

function keyMediansAt(id: CurrentFactor, index: number) {
  const chart = keyMetricCharts(technologies).find((candidate) => candidate.id === id)
  if (chart === undefined) throw new Error(`no ${id} chart in Key metrics`)
  const column = chartColumns(chart.passSeries, chart.axis.unit, grid.scales.length)(index)
  return technologies.map((technology) => {
    const point = seriesOf(chart, technology)?.points[index] ?? null
    return point === null ? null : column.value(point.median)
  })
}

describe('a cell that User scaling shares with Key metrics', () => {
  it('prints its load and event time the same in both', () => {
    const userCountIndex = sweep.userCounts.indexOf(scenario.userCount)
    const scaleIndex = grid.scales.indexOf(userCountSweepScale)
    expect([scenario.cpuSlowdown, userCountIndex >= 0, scaleIndex >= 0]).toEqual([
      userCountSweepCpu,
      true,
      true,
    ])
    const load = loadBlockOf(sweep, technologies)
    const eventRows = eventRowsOf(sweep, technologies)
    const eventColumns = eventColumnsOf(sweep)
    const userScalingTextsAt = technologies.flatMap((technology) => {
      const loadCell = load.rows.find((row) => row.technology === technology)?.cells[userCountIndex]
      const eventRow = eventRows.find((row) => row.technology === technology)
      return [
        loadCell === undefined ? null : loadValueText(loadCell, load.column),
        eventRow === undefined ? null : eventTimeText(eventRow, userCountIndex, eventColumns),
      ]
    })
    const keyTexts = technologies.flatMap((_, index) => [
      keyMediansAt('load', scaleIndex)[index] ?? null,
      keyMediansAt('eventTime', scaleIndex)[index] ?? null,
    ])
    expect(keyTexts.filter((text) => text !== null)).toHaveLength(2 * technologies.length)
    expect(userScalingTextsAt).toEqual(keyTexts)
  })
})

describe('a cell that User scaling shares with the heatmap', () => {
  it('prints its lost share as the heatmap and At a glance do', () => {
    const load = loadBlockOf(sweep, technologies)
    const texts = sweepScenarios.flatMap(({ scenario: shared, resultsByScale: results }) => {
      const board = buildScoreboard(
        results,
        shared,
        scoringRules.defaultFactors,
        technologies,
        scoringRules,
      )
      const userCountIndex = sweep.userCounts.indexOf(shared.userCount)
      return load.rows.map(({ technology, cells }) => {
        const boardRow = board.rows.find((each) => each.technology === technology)
        const lost = lostShareOf(boardRow?.cells[board.scales.indexOf(userCountSweepScale)] ?? null)
        const userScalingLost = cells[userCountIndex]?.lostPercent ?? null
        const where = `${shared.userCount} ${technology}`
        return [
          userScalingLost === null ? null : `${where}: ${lostText(userScalingLost)}`,
          lost === null ? null : `${where}: ${lostText(lost)}`,
        ]
      })
    })
    const userScaling = texts.flatMap(([text]) => text ?? [])
    const heatmap = texts.flatMap(([, text]) => text ?? [])
    expect(userScaling).toEqual(['1600 redux: 5%', '1600 tanstack-query: 3%'])
    expect(userScaling).toEqual(heatmap)
  })
})

describe('a cell that Feature events shares with Key metrics', () => {
  it('prints its event time as Key metrics does at every scale', () => {
    const columnAt = featureEventColumnsOf(grid)
    const rows = featureEventRowsOf(grid, technologies)
    const byScale = grid.scales.map((scale, index) => ({
      eventTimes: technologies.map((technology) => {
        const board = rows.find((row) => row.technology === technology)?.cells[index]?.board ?? null
        return board === null ? null : readingText(board, columnAt(scale))
      }),
      keyMetrics: keyMediansAt('eventTime', index),
    }))
    expect(
      byScale.flatMap(({ keyMetrics }) => keyMetrics).filter((text) => text !== null),
    ).toHaveLength(grid.scales.length * technologies.length)
    for (const { eventTimes, keyMetrics } of byScale) expect(eventTimes).toEqual(keyMetrics)
  })
})
