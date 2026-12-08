import { useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { Chart } from 'react-chartjs-2'
import type { Plugin } from 'chart.js'
import { buildLineData, buildLineOptions } from './chartConfig.ts'
import type { LineChartInstance } from './chartConfig.ts'
import { clampIndex } from '../ui/clampIndex.ts'
import { indexAfterKey } from './chartKeys.ts'
import {
  cursorPlugin,
  offScalePlugin,
  referencePlugin,
  trailingBandPlugin,
  whiskerPlugin,
} from './chartPlugins.ts'
import { setUpCharts } from './chartSetup.ts'
import { useChartTheme } from './chartTheme.ts'
import type { ChartSeries, LineChartLook, LineChartProps } from './chartTypes.ts'
import { highestText } from './offScaleNote.ts'
import { OffScaleNote } from './OffScaleNote.tsx'
import { chartRangesOf } from './outlierRange.ts'
import type { ChartRanges } from './outlierRange.ts'
import { useScrubGesture } from '../ui/useScrubGesture.ts'
import { useChartBinding, useIndexFeed } from './useChartBinding.ts'

setUpCharts()

const chartPlugins: Plugin<'line'>[] = [
  trailingBandPlugin,
  referencePlugin,
  whiskerPlugin,
  cursorPlugin,
  offScalePlugin,
]

const noLook: LineChartLook = {}

function rangesKey(chartId: string, series: readonly ChartSeries[], ranges: ChartRanges) {
  const { full, fitted } = ranges
  const bounds = [full.min, full.max, fitted?.range.min, fitted?.range.max]
  return [chartId, ...series.map(({ style }) => style.technology), ...bounds].join(' ')
}

function indexAtPointer(chart: LineChartInstance, clientX: number, count: number) {
  const xScale = chart.scales.x
  if (xScale === undefined || count === 0) return null
  const offset = clientX - chart.canvas.getBoundingClientRect().left
  const value = xScale.getValueForPixel(offset)
  if (value === undefined) return null
  return clampIndex(Math.round(value), count)
}

export default function BenchLineChart({
  chartId,
  title,
  description,
  readoutId,
  axis,
  categories,
  series,
  look = noLook,
  selectedIndex,
  onSelectIndex,
  onReadoutTrigger,
  formatValueAt,
}: LineChartProps) {
  const colors = useChartTheme()
  const [chart, setChart] = useState<LineChartInstance | null>(null)
  const feedIndex = useIndexFeed(selectedIndex, onSelectIndex)
  const ranges = chartRangesOf(axis, series, look)
  const shownKey = rangesKey(chartId, series, ranges)
  const [scaleChoice, setScaleChoice] = useState({ key: shownKey, showsAll: false })
  if (scaleChoice.key !== shownKey) setScaleChoice({ key: shownKey, showsAll: false })
  const { fitted } = ranges
  const showsAll = fitted === null || scaleChoice.showsAll
  const data = buildLineData(categories, series, colors, look)
  const options = buildLineOptions({
    axis,
    categories,
    range: showsAll ? ranges.full : fitted.range,
    colors,
    look,
    onIndex: feedIndex,
  })
  useChartBinding({ chart, chartId, title, data, selectedIndex })

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const next = indexAfterKey(event.key, selectedIndex, categories.length)
    if (next === null) return
    event.preventDefault()
    onReadoutTrigger('announce')
    onSelectIndex(next)
  }

  function scrubTo(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'mouse' || chart === null) return
    const index = indexAtPointer(chart, event.clientX, categories.length)
    if (index !== null) feedIndex(index)
  }

  const scrubHandlers = useScrubGesture<HTMLDivElement>({
    onScrub: scrubTo,
    onPress: () => onReadoutTrigger('announce'),
    onHover: () => onReadoutTrigger('silent'),
    onScrubbingChange: (isScrubbing) => {
      if (isScrubbing) onReadoutTrigger('silent')
    },
  })

  return (
    <div className="flex h-50 flex-col gap-1 md:h-60">
      {fitted === null ? null : (
        <OffScaleNote
          fitted={fitted}
          highest={highestText(fitted, axis, formatValueAt)}
          showsAll={showsAll}
          onToggle={() => setScaleChoice({ key: shownKey, showsAll: !showsAll })}
        />
      )}
      <div
        tabIndex={0}
        role="group"
        aria-roledescription="chart"
        aria-label={description}
        aria-describedby={readoutId}
        onKeyDown={handleKeyDown}
        {...scrubHandlers}
        data-chart-id={chartId}
        className="relative min-h-0 flex-1 cursor-crosshair touch-pan-y rounded-md select-none"
      >
        <Chart
          type="line"
          ref={(instance) => setChart(instance ?? null)}
          data={data}
          options={options}
          plugins={chartPlugins}
          datasetIdKey="label"
          role="presentation"
          aria-hidden="true"
        />
      </div>
    </div>
  )
}
