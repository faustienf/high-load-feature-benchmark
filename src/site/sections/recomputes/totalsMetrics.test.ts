import { describe, expect, it } from 'vitest'
import { passScenarioLike, technologies } from '../../../analysis/testing/goldenCases.ts'
import type { DetailsColumn } from '../blocks/scaleDetails.ts'
import { detailsColumnsAt } from '../blocks/scaleDetails.ts'
import type { TotalsMetric, TotalsMetricId } from './totalsMetrics.ts'
import {
  barShareOf,
  eventWindowSeconds,
  metricsByIdOf,
  totalsColumnsFor,
  totalsMetricsFor,
  totalsReaderFor,
} from './totalsMetrics.ts'

const normalCpu = passScenarioLike({ userCount: 400, cpuSlowdown: 1 }).resultsByScale

function setupAt(columns: readonly DetailsColumn[]) {
  const metrics = totalsMetricsFor(eventWindowSeconds(columns))
  const byId = metricsByIdOf(metrics)
  const reader = totalsReaderFor(metrics, columns)
  const metricOf = (id: TotalsMetricId): TotalsMetric => {
    const metric = byId.get(id)
    if (metric === undefined) throw new Error(`no metric ${id}`)
    return metric
  }
  const columnOf = (technology: string) => {
    const column = columns.find((candidate) => candidate.technology === technology)
    if (column === undefined) throw new Error(`no column for ${technology}`)
    return column
  }
  return {
    metrics,
    read: (id: TotalsMetricId, technology: string) => reader(metricOf(id), columnOf(technology)),
    share: (id: TotalsMetricId, technology: string) =>
      barShareOf(metricOf(id), columnOf(technology), columns),
  }
}

describe('totals metrics', () => {
  const columns = detailsColumnsAt(normalCpu, 1, technologies)
  const { metrics, read, share } = setupAt(columns)

  it('names the event-cost window from the runs', () => {
    expect(eventWindowSeconds(columns)).toBe(5)
    expect(metrics.find((metric) => metric.id === 'boardEvent')?.label).toBe(
      'Board event, first 5 s',
    )
  })

  it('covers every column of the desktop table with a known metric', () => {
    const known = new Set(metrics.map((metric) => metric.id))
    const specs = totalsColumnsFor(5)
    expect(specs).toHaveLength(17)
    expect(specs.flatMap((spec) => spec.metrics).every((id) => known.has(id))).toBe(true)
  })

  it('prints one decimal count per column and keeps trailing zeros', () => {
    expect(read('mainThread', 'reatom').text).toBe('0.35 ms')
    expect(read('mainThread', 'redux').text).toBe('1.43 ms')
    expect(read('heap', 'zustand').text).toBe('9.8 MB')
  })

  it('prints latencies and lag as whole milliseconds', () => {
    expect(read('latencyP50', 'redux').text).toBe('3 ms')
    expect(read('maxLag', 'redux').text).toBe('127 ms')
  })

  it('marks recomputes above the reference and keeps equal ones unmarked', () => {
    expect(read('recomputeRatio', 'zustand')).toMatchObject({ text: '×2.82', mark: 'over' })
    expect(read('recomputeRatio', 'reatom')).toMatchObject({ text: '×1.00', mark: null })
  })

  it('reads side effects as runs of needed and the final UI as matches', () => {
    expect(read('sideEffects', 'jotai')).toMatchObject({ text: '64 of 64', mark: null })
    expect(read('finalUi', 'jotai')).toMatchObject({ text: 'matches', mark: 'matches' })
  })

  it('scales bars to the largest library shown, and delivery to the schedule', () => {
    expect(share('mainThread', 'redux')).toBe(1)
    expect(share('mainThread', 'reatom')).toBeCloseTo(0.35 / 1.43, 2)
    expect(share('delivered', 'reatom')).toBe(1)
  })
})

describe('totals metrics for a run that fell behind', () => {
  const columns = detailsColumnsAt(normalCpu, 4, technologies)
  const { read, share } = setupAt(columns)

  it('reads undelivered events as delivered of scheduled with a mark', () => {
    expect(read('delivered', 'redux')).toMatchObject({ text: '6,010 of 19,260', mark: 'under' })
    expect(share('delivered', 'redux')).toBeCloseTo(6010 / 19260, 5)
  })
})

describe('totals reader with missing readings', () => {
  const [first] = detailsColumnsAt(normalCpu, 1, ['reatom'])
  if (first === undefined) throw new Error('no reatom column')
  const withoutMount: DetailsColumn = {
    ...first,
    summary: { ...first.summary, mount: null, uiLatencyMs: null },
  }
  const { read, share } = setupAt([withoutMount])

  it('prints a dash and draws no bar', () => {
    expect(read('mount', 'reatom')).toMatchObject({ value: null, text: '—' })
    expect(read('latencyP95', 'reatom').text).toBe('—')
    expect(share('mount', 'reatom')).toBeNull()
  })

  it('marks a heap reading left out as a failed measurement', () => {
    const excluded = setupAt([{ ...first, isHeapExcluded: true }])
    expect(excluded.read('heap', 'reatom').mark).toBe('excluded')
  })
})
