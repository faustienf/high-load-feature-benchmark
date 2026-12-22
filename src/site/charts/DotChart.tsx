import type { KeyboardEvent, PointerEvent } from 'react'
import { useElementWidth } from '../ui/useElementWidth.ts'
import { useScrubGesture } from '../ui/useScrubGesture.ts'
import { axisLabelChars } from './axisLabels.ts'
import { axisRangeOf, rangeExtrasOf } from './axisRange.ts'
import { indexAfterKey } from './chartKeys.ts'
import type { ChartLook, DotChartProps } from './chartTypes.ts'
import { DotColumns } from './DotColumns.tsx'
import { dotGridOf, groupLayoutOf, pointAt } from './dotLayout.ts'
import { GroupLabels } from './GroupLabels.tsx'

const noLook: ChartLook = {}

export function DotChart({
  chartId,
  description,
  readoutId,
  axis,
  categories,
  series,
  look = noLook,
  room,
  selectedIndex,
  onSelectIndex,
  onPickStart,
  valueText,
}: DotChartProps) {
  const [plotRef, width] = useElementWidth<HTMLDivElement>()
  const range = axisRangeOf(axis, series, rangeExtrasOf(look))
  const layout = groupLayoutOf(width, series.length, categories.length)
  const grid = dotGridOf(width, room.plotHeight, layout.columns)
  const isMeasured = width > 0

  function pickAt(event: PointerEvent<HTMLDivElement>) {
    const bounds = event.currentTarget.getBoundingClientRect()
    if (bounds.width === 0) return
    const offset = Math.min(Math.max(event.clientX - bounds.left, 0), bounds.width - 1)
    const index = pointAt(offset, bounds.width, layout, categories.length)
    if (index !== selectedIndex) onSelectIndex(index)
  }

  const scrubHandlers = useScrubGesture<HTMLDivElement>({
    onScrub: pickAt,
    onPress: onPickStart,
    mouseScrubsOnPress: true,
    capturesPointer: true,
  })

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const next = indexAfterKey(event.key, selectedIndex, categories.length)
    if (next === null) return
    event.preventDefault()
    onPickStart()
    onSelectIndex(next)
  }

  return (
    <div
      className="pt-2 text-xs"
      style={{ paddingRight: `calc(${axisLabelChars(axis, range, look)}ch + 0.5rem)` }}
    >
      <div
        ref={plotRef}
        tabIndex={0}
        role="group"
        aria-roledescription="chart"
        aria-label={description}
        aria-describedby={readoutId}
        onKeyDown={handleKeyDown}
        {...scrubHandlers}
        onClick={pickAt}
        data-chart-id={chartId}
        className="cursor-pointer touch-pan-y select-none focus-visible:outline-offset-0"
      >
        {isMeasured ? (
          <DotColumns
            grid={grid}
            layout={layout}
            axis={axis}
            range={range}
            look={look}
            categories={categories}
            series={series}
            selectedIndex={selectedIndex}
          />
        ) : null}
      </div>
      {isMeasured && room.hasGroupLabels ? (
        <GroupLabels
          grid={grid}
          layout={layout}
          series={series}
          selectedIndex={selectedIndex}
          valueText={valueText}
        />
      ) : null}
    </div>
  )
}
