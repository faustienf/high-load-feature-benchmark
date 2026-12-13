import { describe, expect, it } from 'vitest'
import type { HeadroomCell, ScaleVerdict } from '../../../analysis/scaleVerdicts.ts'
import { buildScaleVerdicts } from '../../../analysis/scaleVerdicts.ts'
import { scalesOf } from '../../../analysis/scales.ts'
import { buildScoreboard } from '../../../analysis/scoreboard.ts'
import { scoringRules } from '../../../analysis/scoringRules.ts'
import { buildStatsByScale } from '../../../analysis/statsByScale.ts'
import { goldenCases, migratedPass, technologies } from '../../../analysis/testing/goldenCases.ts'
import { chartColumns } from '../../charts/chartColumns.ts'
import { lostText } from '../../format/numberText.ts'
import { buildPalette } from '../../palette/palette.ts'
import { lostShareOf } from '../heatmap/deliveredShare.ts'
import { keyMetricChart, keyMetrics } from '../keyMetrics/keyMetricDefinitions.ts'
import type { KeyMetric } from '../keyMetrics/keyMetricDefinitions.ts'
import type { DetailRow } from './headroomDetails.ts'
import {
  deliveredSummary,
  eventTimeSummary,
  growthSummary,
  headroomFormats,
  headroomRows,
  issueRows,
  latencySummary,
  loadLines,
  lostShareText,
  readoutLineCount,
  readoutRows,
} from './headroomDetails.ts'

function measuredCell(overrides: Partial<HeadroomCell> = {}): HeadroomCell {
  return {
    scale: 2,
    isTimedOut: false,
    band: 'medium',
    isBandUncertain: false,
    endLoadPercent: { median: 42, min: 38, max: 47 },
    endLoadRunCount: 3,
    deliveredPercent: 100,
    uiLatencyP95Ms: 6,
    ...overrides,
  }
}

function verdictWith(overrides: Partial<ScaleVerdict> = {}): ScaleVerdict {
  return {
    technology: 'a',
    firstScale: 1,
    lastScale: 4,
    firstEventTimeMs: 0.5,
    lastEventTimeMs: 1.25,
    growth: 2.5,
    headroom: [measuredCell()],
    mismatch: null,
    issues: [],
    ...overrides,
  }
}

const runIssues = goldenCases.find((entry) => entry.name.startsWith('run issues'))

function bandOf(cell: HeadroomCell) {
  const band = readoutRows({ verdict: verdictWith(), cell, mismatch: null }).find(
    (row) => row.id === 'band',
  )
  return band === undefined ? null : [band.value, band.note]
}

function rowText({ label, value, note }: DetailRow) {
  return note === undefined ? `${label}: ${value}` : `${label}: ${value} · ${note}`
}

describe('headroom cell texts', () => {
  it('names the band with its room on a second line and marks a band the runs disagree on', () => {
    expect(bandOf(measuredCell())).toEqual(['≤50%', 'room for 2×'])
    expect(bandOf(measuredCell({ isBandUncertain: true }))).toEqual(['≈ ≤50%', 'room for 2×'])
    expect(bandOf(measuredCell({ band: null }))).toEqual(['no load reading', undefined])
  })

  it('says why a cell is saturated', () => {
    const timedOut = measuredCell({ band: 'saturated', isTimedOut: true, deliveredPercent: null })
    const behind = measuredCell({ band: 'saturated', deliveredPercent: 80 })
    const busy = measuredCell({ band: 'saturated', endLoadPercent: null })
    expect(bandOf(timedOut)).toEqual(['saturated', 'timed out'])
    expect(bandOf(behind)).toEqual(['saturated', 'events lost'])
    expect(bandOf({ ...behind, isBandUncertain: true })).toEqual(['≈ saturated', 'events lost'])
    expect(bandOf(busy)).toEqual(['saturated', 'no room left'])
  })

  it('puts the load median in the table cell with the run range under it, and only the median when the runs agree', () => {
    expect(loadLines(measuredCell())).toEqual({ value: '42%', note: 'runs 38–47%' })
    expect(loadLines(measuredCell({ endLoadPercent: { median: 30, min: 30, max: 30 } }))).toEqual({
      value: '30%',
      note: null,
    })
  })

  it('puts a missing reading or a timeout under an empty load cell', () => {
    expect(loadLines(measuredCell({ endLoadPercent: null }))).toEqual({
      value: null,
      note: 'no load reading',
    })
    expect(loadLines(measuredCell({ band: null, endLoadPercent: null }))).toEqual({
      value: null,
      note: 'no load reading',
    })
    expect(loadLines(measuredCell({ band: 'saturated', endLoadPercent: null }))).toEqual({
      value: null,
      note: 'no load reading',
    })
    expect(
      loadLines(measuredCell({ band: 'saturated', isTimedOut: true, endLoadPercent: null })),
    ).toEqual({ value: null, note: 'every run timed out' })
  })

  it('flags the latency as a lower bound when events were lost', () => {
    expect(latencySummary(measuredCell())).toBe('6 ms')
    expect(latencySummary(measuredCell({ deliveredPercent: 90, uiLatencyP95Ms: 7319 }))).toBe(
      '≥ 7.3 s',
    )
  })

  it('lists timed-out and hidden runs, or says there were none', () => {
    expect(issueRows(null)).toEqual([{ id: 'issues', label: 'Issues', value: 'none' }])
    expect(issueRows({ scale: 2, attempts: 4, failedRuns: 1, hiddenRuns: 1 })).toEqual([
      { id: 'timedOut', label: 'Timed out', value: '1 of 4 runs' },
      { id: 'hidden', label: 'Hidden tab', value: '1 of 4 not counted' },
    ])
  })

  it('shows the event time from the first to the last scale with the same digits', () => {
    expect(eventTimeSummary(verdictWith())).toBe('0.50 ms → 1.25 ms')
    expect(growthSummary(verdictWith())).toBe('×2.5 · scale 1 → 4')
    const single = verdictWith({ firstScale: 3, lastScale: 3, growth: null })
    expect(eventTimeSummary(single)).toBe('1.25 ms')
    expect(growthSummary(single)).toBe('—')
  })
})

describe('headroom readout', () => {
  it('keeps one line per fact, second lines for the room and the load range, and grows for extra issues', () => {
    const plain = readoutRows({ verdict: verdictWith(), cell: measuredCell(), mismatch: null })
    const withIssues = readoutRows({
      verdict: verdictWith({ issues: [{ scale: 2, attempts: 4, failedRuns: 1, hiddenRuns: 1 }] }),
      cell: measuredCell(),
      mismatch: null,
    })
    expect(plain.map((row) => row.label)).toEqual([
      'Headroom',
      'Load, last 5 s',
      'UI latency p95',
      'Delivered',
      'Issues',
      'UI mismatch',
      'Event time',
      'Growth',
    ])
    expect(plain.find((row) => row.id === 'load')).toEqual({
      id: 'load',
      label: 'Load, last 5 s',
      value: '42%',
      note: 'runs 38–47%',
    })
    const roomLine = 1
    const loadRangeLine = 1
    const titleLines = 2
    expect(readoutLineCount([plain, withIssues])).toBe(
      titleLines + withIssues.length + roomLine + loadRangeLine,
    )
  })

  it('prints every load, p95, delivered share and event time as Key metrics does at that scale, whatever the filter', () => {
    const palette = buildPalette(technologies)
    const filters = [technologies, technologies.slice(0, 2), technologies.slice(-1)]
    for (const { results } of goldenCases) {
      const scales = scalesOf(results)
      const grid = buildStatsByScale(results, technologies)
      const passVerdicts = buildScaleVerdicts(results, technologies)
      const formats = headroomFormats(passVerdicts, grid)
      for (const shown of filters) {
        const verdicts = passVerdicts.filter((verdict) => shown.includes(verdict.technology))
        const rows = headroomRows(verdicts, scales, results)
        const chartAt = (metric: KeyMetric, scale: number) => {
          const chart = keyMetricChart(metric, grid, shown, palette)
          const columns = chartColumns(chart.passSeries, chart.axis.unit, grid.scales.length)
          return columns(grid.scales.indexOf(scale))
        }
        for (const point of rows.flatMap((row) => row.points.flatMap((each) => each ?? []))) {
          const { cell, verdict } = point
          const load = cell.endLoadPercent
          if (load !== null) {
            const chart = chartAt(keyMetrics.load, cell.scale).spread(
              load.median,
              load.min,
              load.max,
            )
            expect(loadLines(cell, formats.load(cell.scale))).toEqual({
              value: chart.value,
              note: chart.range === null ? null : `runs ${chart.range}`,
            })
          }
          if (cell.uiLatencyP95Ms !== null) {
            expect(latencySummary(cell, formats.latency(cell.scale))).toContain(
              chartAt(keyMetrics.latency, cell.scale).value(cell.uiLatencyP95Ms),
            )
          }
          if (cell.deliveredPercent !== null) {
            expect(deliveredSummary(cell, formats.delivered(cell.scale))).toBe(
              chartAt(keyMetrics.delivered, cell.scale).value(cell.deliveredPercent),
            )
          }
          const { firstScale, lastScale, firstEventTimeMs, lastEventTimeMs } = verdict
          if (firstEventTimeMs !== null && lastEventTimeMs !== null && firstScale !== lastScale) {
            expect(eventTimeSummary(verdict, formats.eventTime)).toBe(
              `${chartAt(keyMetrics.event, firstScale).value(firstEventTimeMs)} → ${chartAt(keyMetrics.event, lastScale).value(lastEventTimeMs)}`,
            )
          }
        }
      }
    }
  })

  it('prints every text of a library the same whichever libraries the filter hides', () => {
    for (const { results } of goldenCases) {
      const scales = scalesOf(results)
      const grid = buildStatsByScale(results, technologies)
      const verdicts = buildScaleVerdicts(results, technologies)
      const formats = headroomFormats(verdicts, grid)
      const textsOf = (shown: readonly string[], technology: string) => {
        const rows = headroomRows(
          verdicts.filter((verdict) => shown.includes(verdict.technology)),
          scales,
          results,
        )
        const row = rows.find((each) => each.verdict.technology === technology)
        if (row === undefined) return []
        const rowTexts = [
          eventTimeSummary(row.verdict, formats.eventTime),
          growthSummary(row.verdict, formats.growth),
        ]
        return row.points.reduce(
          (texts, point) =>
            point === null
              ? texts
              : [
                  ...texts,
                  JSON.stringify(loadLines(point.cell, formats.load(point.cell.scale))),
                  latencySummary(point.cell, formats.latency(point.cell.scale)),
                  deliveredSummary(point.cell, formats.delivered(point.cell.scale)),
                  ...readoutRows(point, formats).map(rowText),
                ],
          rowTexts,
        )
      }
      for (const technology of technologies) {
        expect(textsOf([technology], technology), technology).toEqual(
          textsOf(technologies, technology),
        )
      }
    }
  })

  it('prints the lost share At a glance and the heatmap print for the same cell', () => {
    const texts = migratedPass.scenarios.flatMap(({ scenario, resultsByScale }) => {
      const board = buildScoreboard(
        resultsByScale,
        scenario,
        scoringRules.defaultFactors,
        technologies,
        scoringRules,
      )
      return buildScaleVerdicts(resultsByScale, technologies).flatMap((verdict) => {
        const row = board.rows.find((each) => each.technology === verdict.technology)
        return verdict.headroom.map((cell) => {
          const lost = lostShareOf(row?.cells[board.scales.indexOf(cell.scale)] ?? null)
          return [lostShareText(cell), lost === null ? null : lostText(lost)]
        })
      })
    })
    expect(texts.filter(([headroom]) => headroom !== null).length).toBeGreaterThan(0)
    for (const [headroom, glance] of texts) expect(headroom).toBe(glance)
  })

  it('reads the issues, mismatch and timed-out cells of the run-issues case', () => {
    if (runIssues === undefined) throw new Error('the golden has no run-issues case')
    const scales = scalesOf(runIssues.results)
    const rows = headroomRows(
      buildScaleVerdicts(runIssues.results, technologies),
      scales,
      runIssues.results,
    )
    const points = rows.flatMap((row) => row.points.flatMap((point) => point ?? []))
    const values = points.flatMap((point) => readoutRows(point)).map(rowText)
    expect(values.some((value) => value.startsWith('Timed out: '))).toBe(true)
    expect(values.some((value) => value === 'Headroom: saturated · timed out')).toBe(true)
    expect(points.some((point) => point.mismatch !== null)).toBe(true)
  })
})
