import { describe, expect, it } from 'vitest'
import { buildStatsByScale } from '../../../analysis/statsByScale.ts'
import { goldenCases, technologies } from '../../../analysis/testing/goldenCases.ts'
import type { ResultsByScale, RunResult } from '../../../results/passTypes.ts'
import { buildPalette } from '../../palette/palette.ts'
import { directionNote, tableNote } from '../metricCharts/directionNote.ts'
import { keyMetricChart, keyMetrics, keyMetricsFor } from './keyMetricDefinitions.tsx'
import { scaleCategory } from '../../charts/categories.ts'

const [firstCase] = goldenCases
const slowedCase = goldenCases.find((each) => each.cpuSlowdown > 1)

const everyFactor = ['mountTime', 'filterSort', 'eventTime', 'uiLatency', 'load', 'lostEvents']

function runWithoutMountOrFilterSort(delivered = 9): RunResult {
  return {
    boardEventTimeMs: 1,
    appEventTimeMs: null,
    filterSortEventTimeMs: null,
    endLoadPercent: 20,
    mountTimeMs: null,
    mountHeapMb: null,
    deriveMs: null,
    uiLatencyP95Ms: 5,
    mismatchCount: 0,
    mismatches: [],
    delivered,
    scheduled: 10,
    wasHidden: false,
    measuredAt: '2026-01-01T00:00:00.000Z',
    details: null,
  }
}

describe('keyMetricsFor', () => {
  const grid = buildStatsByScale(firstCase?.results ?? {}, technologies)

  it('shows one metric per Score factor in the shown order', () => {
    expect(keyMetricsFor(grid).map((metric) => metric.factor)).toEqual(everyFactor)
  })

  it('keys every chart by its factor and names it after the factor', () => {
    const charts = keyMetricsFor(grid).map((metric) =>
      keyMetricChart(metric, grid, technologies, buildPalette(technologies)),
    )
    expect(charts.map((chart) => [chart.id, chart.title, chart.tab])).toEqual([
      ['mountTime', 'Mount time', 'Mount time'],
      ['filterSort', 'Filter & sort', 'Filter & sort'],
      ['eventTime', 'Event time', 'Event time'],
      ['uiLatency', 'UI latency p95', 'UI latency p95'],
      ['load', 'Main-thread load', 'Main-thread load'],
      ['lostEvents', 'Lost events', 'Lost events'],
    ])
  })

  it('shows the same metrics, lost events included, when the CPU is slowed down', () => {
    const slowedGrid = buildStatsByScale(slowedCase?.results ?? {}, technologies)
    expect(slowedCase?.cpuSlowdown).toBe(4)
    expect(keyMetricsFor(slowedGrid).map((metric) => metric.factor)).toEqual(everyFactor)
  })

  it('leaves out a metric no run measured', () => {
    const results: ResultsByScale = {
      '1': { a: { runs: [runWithoutMountOrFilterSort()], failedRuns: 0 } },
    }
    const factors = keyMetricsFor(buildStatsByScale(results, ['a'])).map((metric) => metric.factor)
    expect(factors).toEqual(['eventTime', 'uiLatency', 'load', 'lostEvents'])
  })

  it('reads lost events as the median and spread of the undelivered share of the counted runs', () => {
    const runs = [9, 8, 7].map(runWithoutMountOrFilterSort)
    const results: ResultsByScale = { '1': { a: { runs, failedRuns: 0 } } }
    const stats = buildStatsByScale(results, ['a']).rows[0]?.byScale[0]
    expect(
      stats === null || stats === undefined ? null : keyMetrics.lostEvents.read(stats),
    ).toEqual({
      median: 20,
      min: 10,
      max: 30,
    })
  })
})

describe('labels', () => {
  it('states a log axis and which way is better, with no unit: every value prints its own', () => {
    const { eventTime, load, lostEvents } = keyMetrics
    expect(directionNote(eventTime.axis, eventTime.better)).toBe('log scale · lower is better ↓')
    expect(directionNote(load.axis, load.better)).toBe('lower is better ↓')
    expect(directionNote(lostEvents.axis, lostEvents.better)).toBe('lower is better ↓')
  })

  it('names the two lines of a table cell instead of the axis the table does not have', () => {
    expect(tableNote(keyMetrics.eventTime.better)).toBe('median · runs · lower is better ↓')
  })

  it('names a scale with its subscription count', () => {
    expect(scaleCategory(4)).toEqual({
      tick: ['Scale 4', '26K subs'],
      short: '4',
      label: 'Scale 4 · 26K subs',
      title: 'Scale 4 · 26K subscriptions',
    })
  })
})
