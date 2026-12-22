import { describe, expect, it } from 'vitest'
import { buildPalette } from '../palette/palette.ts'
import { scaleCategories } from './categories.ts'
import { chartColumns } from './chartColumns.ts'
import type { ChartSeries, ValueAxis } from './chartTypes.ts'
import { describeChart } from './describeChart.ts'

const palette = buildPalette(['reatom', 'redux', 'jotai'])
const categories = scaleCategories([1, 2])
const msLog: ValueAxis = { kind: 'log', unit: 'ms', minRange: 1 }
const percent: ValueAxis = { kind: 'linear', unit: '%', minRange: 100 }

function seriesOf(technology: string, points: ChartSeries['points']): ChartSeries {
  return { style: palette.of(technology), points }
}

describe('describeChart', () => {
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
    expect(describeChart('Event time', msLog, categories, series, columns)).toBe(
      'Event time, in milliseconds, logarithmic axis, 3 libraries, one dot column per app scale. Scale 2 · 13K subscriptions: lowest Reatom 0.70 ms, highest Redux Toolkit 6.27 ms. Use the arrow keys to pick the app scale.',
    )
  })

  it('adds what the marked lines mean', () => {
    const series = [seriesOf('reatom', [{ median: 20, min: 20, max: 20 }, null])]
    const columns = chartColumns(series, percent.unit, categories.length)
    const look = { limitLines: { lines: [], summary: 'Headroom lines: room ×3 up to 33% load.' } }
    expect(describeChart('Load', percent, categories, series, columns, look)).toContain(
      ' Headroom lines: room ×3 up to 33% load. Use the arrow keys',
    )
  })

  it('names the arrow keys only when there is another scale to pick', () => {
    const series = [seriesOf('reatom', [{ median: 2, min: 2, max: 2 }])]
    const columns = chartColumns(series, msLog.unit, 1)
    const text = describeChart('Mount time', msLog, scaleCategories([1]), series, columns)
    expect(text).toContain('Scale 1')
    expect(text).not.toContain('arrow keys')
  })

  it('says when there is nothing to describe', () => {
    const columns = chartColumns([], percent.unit, categories.length)
    expect(describeChart('Load', percent, categories, [], columns)).toBe(
      'Load, in percent, 0 libraries, one dot column per app scale. No readings.',
    )
  })
})
