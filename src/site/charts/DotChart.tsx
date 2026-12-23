import { useState } from 'react'
import type { KeyboardEvent, MouseEvent, PointerEvent } from 'react'
import { useElementWidth } from '../ui/useElementWidth.ts'
import { usePressOutside } from '../ui/usePressOutside.ts'
import { useScrubGesture } from '../ui/useScrubGesture.ts'
import { axisLabelChars } from './axisLabels.ts'
import { axisRangeOf } from './axisRange.ts'
import { indexAfterKey } from './chartKeys.ts'
import type { ChartLook, DotChartProps } from './chartTypes.ts'
import { DotColumns } from './DotColumns.tsx'
import { columnAt, dotGridOf, groupLayoutOf, rowAt } from './dotLayout.ts'
import { GroupLabels } from './GroupLabels.tsx'
import { PointedCaption } from './PointedCaption.tsx'
import type { PointedDot } from './pointedReading.ts'
import { isSameDot, pointedLevelTexts, pointedReadingOf } from './pointedReading.ts'

const noLook: ChartLook = {}

function isMouseClick({ nativeEvent }: MouseEvent) {
  return 'pointerType' in nativeEvent && nativeEvent.pointerType === 'mouse'
}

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
  valueTextAt,
}: DotChartProps) {
  const [plotRef, width] = useElementWidth<HTMLDivElement>()
  const [pointed, setPointed] = useState<PointedDot | null>(null)
  const frameRef = usePressOutside<HTMLDivElement>(pointed !== null, () => setPointed(null))
  const range = axisRangeOf(axis, series)
  const layout = groupLayoutOf(width, series.length, categories.length)
  const grid = dotGridOf(width, room.plotHeight, layout.columns)
  const isMeasured = width > 0
  const levels = pointedLevelTexts(axis, range, series, valueTextAt)
  const gutter = `${axisLabelChars(axis, range, look, levels)}ch + 0.5rem`
  const reading =
    pointed === null
      ? null
      : pointedReadingOf({
          dot: pointed,
          axis,
          range,
          rows: grid.rows,
          categories,
          series,
          valueTextAt,
        })

  function pointAt(event: MouseEvent<HTMLDivElement>) {
    const bounds = event.currentTarget.getBoundingClientRect()
    if (bounds.width === 0) return null
    const offset = Math.min(Math.max(event.clientX - bounds.left, 0), bounds.width - 1)
    const place = columnAt(offset, bounds.width, layout, categories.length)
    const dot = { ...place, row: rowAt(event.clientY - bounds.top, grid) }
    if (!isSameDot(pointed, dot)) setPointed(dot)
    return dot
  }

  function pickAt(event: MouseEvent<HTMLDivElement>) {
    const dot = pointAt(event)
    if (dot !== null && dot.index !== selectedIndex) onSelectIndex(dot.index)
  }

  const scrubHandlers = useScrubGesture<HTMLDivElement>({
    onScrub: pickAt,
    onPress: onPickStart,
    onHover: pointAt,
    mouseScrubsOnPress: true,
    capturesPointer: true,
  })

  function handleClick(event: MouseEvent<HTMLDivElement>) {
    if (!isMouseClick(event)) pickAt(event)
  }

  function handlePointerLeave(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'mouse') setPointed(null)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const next = indexAfterKey(event.key, selectedIndex, categories.length)
    if (next === null) return
    event.preventDefault()
    onPickStart()
    onSelectIndex(next)
  }

  return (
    <div ref={frameRef} className="pt-5 text-xs" style={{ paddingRight: `calc(${gutter})` }}>
      <div
        ref={plotRef}
        tabIndex={0}
        role="group"
        aria-roledescription="chart"
        aria-label={description}
        aria-describedby={readoutId}
        onKeyDown={handleKeyDown}
        {...scrubHandlers}
        onPointerLeave={handlePointerLeave}
        onClick={handleClick}
        data-chart-id={chartId}
        className="relative cursor-pointer touch-pan-y select-none focus-visible:outline-offset-0"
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
            reading={reading}
          />
        ) : null}
        {isMeasured && reading !== null ? (
          <PointedCaption grid={grid} layout={layout} reading={reading} gutter={gutter} />
        ) : null}
      </div>
      {isMeasured && room.hasGroupLabels ? (
        <GroupLabels
          grid={grid}
          layout={layout}
          series={series}
          selectedIndex={selectedIndex}
          valueText={valueTextAt(selectedIndex)}
        />
      ) : null}
    </div>
  )
}
