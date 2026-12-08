import { describe, expect, it } from 'vitest'
import { buildStatsByScale } from '../../../analysis/statsByScale.ts'
import { goldenCases, technologies } from '../../../analysis/testing/goldenCases.ts'
import type { ResultsByScale, RunResult } from '../../../results/passTypes.ts'
import { directionNote } from '../metricCharts/directionNote.ts'
import { keyMetricsFor } from './keyMetricDefinitions.ts'
import { scaleCategory } from '../../charts/categories.ts'

const [firstCase] = goldenCases

function runWithoutMount(): RunResult {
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
    delivered: 9,
    scheduled: 10,
    wasHidden: false,
    measuredAt: '2026-01-01T00:00:00.000Z',
    details: null,
  }
}

describe('keyMetricsFor', () => {
  const grid = buildStatsByScale(firstCase?.results ?? {}, technologies)

  it('shows event, load, latency and mount at normal CPU speed', () => {
    expect(keyMetricsFor(1, grid).map((metric) => metric.id)).toEqual([
      'event',
      'load',
      'latency',
      'mount',
    ])
  })

  it('puts delivered first, full width, when the CPU is slowed down', () => {
    const [delivered, ...rest] = keyMetricsFor(4, grid)
    expect(delivered).toMatchObject({ id: 'delivered', isWide: true, better: 'higher' })
    expect(rest.every((metric) => !metric.isWide)).toBe(true)
  })

  it('leaves out a metric no run measured', () => {
    const results: ResultsByScale = { '1': { a: { runs: [runWithoutMount()], failedRuns: 0 } } }
    const ids = keyMetricsFor(4, buildStatsByScale(results, ['a'])).map((metric) => metric.id)
    expect(ids).toEqual(['delivered', 'event', 'load', 'latency'])
  })

  it('reads the median and spread of the counted runs', () => {
    const results: ResultsByScale = { '1': { a: { runs: [runWithoutMount()], failedRuns: 0 } } }
    const [delivered] = keyMetricsFor(4, buildStatsByScale(results, ['a']))
    const stats = buildStatsByScale(results, ['a']).rows[0]?.byScale[0]
    expect(stats === null || stats === undefined ? null : delivered?.read(stats)).toEqual({
      median: 90,
      min: 90,
      max: 90,
    })
  })
})

describe('labels', () => {
  it('states the unit, the axis and which way is better', () => {
    const [event, load] = keyMetricsFor(
      1,
      buildStatsByScale(firstCase?.results ?? {}, technologies),
    )
    expect(event === undefined ? '' : directionNote(event.axis, event.better)).toBe(
      'ms · log scale · lower is better ↓',
    )
    expect(load === undefined ? '' : directionNote(load.axis, load.better)).toBe(
      '% · lower is better ↓',
    )
  })

  it('names a scale with its subscription count', () => {
    expect(scaleCategory(4)).toEqual({
      tick: ['Scale 4', '26K subs'],
      compactTick: ['Scale 4', '26K'],
      label: 'Scale 4 · 26K subs',
      title: 'Scale 4 · 26K subscriptions',
    })
  })
})
