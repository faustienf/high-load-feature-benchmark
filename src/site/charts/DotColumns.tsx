import { useId } from 'react'
import type { AxisRange } from './axisRange.ts'
import type { ChartCategory, ChartLook, ChartSeries, ValueAxis } from './chartTypes.ts'
import { axisGapPx, DotFrame } from './DotFrame.tsx'
import type { DotGrid, GroupLayout } from './dotLayout.ts'
import { dotRowsOf } from './dotLayout.ts'
import { otherScaleColor, otherScaleRingLook, PointColumn } from './PointColumn.tsx'

const otherMarkSize = { most: 4, columnShare: 0.45 } as const
const pickedMarkSize = { most: 10, columnShare: 1.1 } as const

type PointMarksProps = {
  grid: DotGrid
  layout: GroupLayout
  categories: readonly ChartCategory[]
  selectedIndex: number
}

function PointMarks({ grid, layout, categories, selectedIndex }: PointMarksProps) {
  const { groups, slot, dotsPerPoint } = layout
  const columnWidth = dotsPerPoint * grid.pitch
  return (
    <div
      aria-hidden="true"
      className="relative h-5 border-t border-line-strong"
      style={{ marginTop: axisGapPx }}
    >
      {Array.from({ length: groups }, (_, group) =>
        categories.map(({ label }, index) => {
          const isPicked = index === selectedIndex
          const { most, columnShare } = isPicked ? pickedMarkSize : otherMarkSize
          const size = Math.min(most, columnWidth * columnShare)
          return (
            <span
              key={`${group} ${label}`}
              className={`absolute top-3 -translate-1/2 rounded-full ${isPicked ? 'border-accent' : 'border-ink-muted'}`}
              style={{
                left: (group * slot + (index + 0.5) * dotsPerPoint) * grid.pitch,
                borderWidth: size / 2,
              }}
            />
          )
        }),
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
}: DotColumnsProps) {
  const fadeId = useId()
  const { slot, dotsPerPoint } = layout
  const rowOf = (value: number) => dotRowsOf(value, axis.kind, range, grid.rows)
  return (
    <>
      <DotFrame grid={grid} axis={axis} range={range} look={look}>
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
        {series.map(({ style, points }, group) => (
          <g key={style.technology} data-tech={style.technology}>
            {points.map((spread, index) =>
              spread === null ? null : (
                <PointColumn
                  key={categories[index]?.label ?? index}
                  grid={grid}
                  x={group * slot + index * dotsPerPoint}
                  dots={dotsPerPoint}
                  medianRow={rowOf(spread.median)}
                  highestRow={look.hasSpread === false ? 0 : rowOf(spread.max)}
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
