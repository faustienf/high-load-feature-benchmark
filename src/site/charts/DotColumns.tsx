import { useId } from 'react'
import type { AxisRange } from './axisRange.ts'
import type { ChartCategory, ChartLook, ChartSeries, ValueAxis } from './chartTypes.ts'
import { axisGapPx, DotFrame } from './DotFrame.tsx'
import type { DotGrid, GroupLayout } from './dotLayout.ts'
import { columnStart, dotRowsOf, rowMiddle } from './dotLayout.ts'
import { otherScaleColor, otherScaleRingLook, PointColumn } from './PointColumn.tsx'
import { PointedDots, PointedGuides } from './PointedDots.tsx'
import type { PointedReading } from './pointedReading.ts'

const longestMarkPx = 16
const markColumnShare = 0.7

type PointMarksProps = {
  grid: DotGrid
  layout: GroupLayout
  categories: readonly ChartCategory[]
  selectedIndex: number
}

function PointMarks({ grid, layout, categories, selectedIndex }: PointMarksProps) {
  const { groups, slot, dotsPerPoint } = layout
  const markWidth = Math.min(longestMarkPx, dotsPerPoint * grid.pitch * markColumnShare)
  return (
    <div
      aria-hidden="true"
      className="relative h-5 border-t border-line-strong"
      style={{ marginTop: axisGapPx }}
    >
      {Array.from({ length: groups }, (_, group) =>
        categories.map(({ label }, index) => (
          <span
            key={`${group} ${label}`}
            className={`absolute top-2.5 -translate-x-1/2 border-t-2 ${index === selectedIndex ? 'border-accent forced-colors:border-[Highlight]' : 'border-line-strong'}`}
            style={{
              left: (group * slot + (index + 0.5) * dotsPerPoint) * grid.pitch,
              width: markWidth,
            }}
          />
        )),
      )}
    </div>
  )
}

type DotColumnsProps = {
  grid: DotGrid
  layout: GroupLayout
  axis: ValueAxis
  range: AxisRange
  look: ChartLook
  categories: readonly ChartCategory[]
  series: readonly ChartSeries[]
  selectedIndex: number
  reading: PointedReading | null
}

export function DotColumns({
  grid,
  layout,
  axis,
  range,
  look,
  categories,
  series,
  selectedIndex,
  reading,
}: DotColumnsProps) {
  const fadeId = useId()
  const rowOf = (value: number) => dotRowsOf(value, axis.kind, range, grid.rows)
  return (
    <>
      <DotFrame
        grid={grid}
        axis={axis}
        range={range}
        look={look}
        pointedLevel={
          reading === null ? null : { top: rowMiddle(reading.row, grid), text: reading.level }
        }
      >
        <defs>
          <linearGradient
            id={fadeId}
            gradientUnits="userSpaceOnUse"
            x1={0}
            x2={0}
            y1={grid.height}
            y2={0}
          >
            <stop offset="0%" className="[stop-color:var(--color-part-3)]" />
            <stop offset="60%" className="[stop-color:var(--color-ink-muted)]" />
          </linearGradient>
        </defs>
        {reading === null ? null : <PointedGuides grid={grid} layout={layout} reading={reading} />}
        {series.map(({ style, points }, group) => (
          <g key={style.technology} data-tech={style.technology}>
            {points.map((spread, index) =>
              spread === null ? null : (
                <PointColumn
                  key={categories[index]?.label ?? index}
                  grid={grid}
                  x={columnStart({ group, index }, layout)}
                  dots={layout.dotsPerPoint}
                  medianRow={rowOf(spread.median)}
                  highestRow={rowOf(spread.max)}
                  paint={
                    index === selectedIndex
                      ? { stroke: style.color, zeroStroke: style.color }
                      : {
                          stroke: `url(#${fadeId})`,
                          zeroStroke: otherScaleColor,
                          ringClass: otherScaleRingLook,
                        }
                  }
                />
              ),
            )}
          </g>
        ))}
        {reading === null ? null : <PointedDots grid={grid} layout={layout} reading={reading} />}
      </DotFrame>
      <PointMarks
        grid={grid}
        layout={layout}
        categories={categories}
        selectedIndex={selectedIndex}
      />
    </>
  )
}
