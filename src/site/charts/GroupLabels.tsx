import type { CSSProperties } from 'react'
import { Marker } from '../palette/Marker.tsx'
import type { ChartSeries } from './chartTypes.ts'
import type { DotGrid, GroupLayout } from './dotLayout.ts'

const leastWideGroupPx = 120

function underPickedMark(text: string, markLeft: number, groupWidth: number): CSSProperties {
  const centered = `${markLeft}px - ${text.length / 2}ch`
  const atGroupEnd = `${groupWidth}px - ${text.length}ch`
  return { marginLeft: `max(0px, min(${centered}, ${atGroupEnd}))` }
}

type GroupLabelsProps = {
  grid: DotGrid
  layout: GroupLayout
  series: readonly ChartSeries[]
  selectedIndex: number
  valueText: (value: number) => string
}

export function GroupLabels({ grid, layout, series, selectedIndex, valueText }: GroupLabelsProps) {
  const columnWidth = layout.dotsPerPoint * grid.pitch
  const markLeft = (selectedIndex + 0.5) * columnWidth
  return (
    <div aria-hidden="true" className="mt-0.5 flex text-xs leading-4">
      {series.map(({ style, points }) => {
        const median = points[selectedIndex]?.median
        const text = median === undefined ? '–' : valueText(median)
        const groupWidth = points.length * columnWidth
        return (
          <div
            key={style.technology}
            className="shrink-0"
            style={{ width: layout.slot * grid.pitch }}
          >
            <p
              className="font-bold whitespace-nowrap text-ink tabular-nums"
              style={
                groupWidth < leastWideGroupPx
                  ? undefined
                  : underPickedMark(text, markLeft, groupWidth)
              }
            >
              {text}
            </p>
            <p className="flex gap-1 pr-1 text-[0.6875rem] text-ink-muted">
              <span className="flex h-4 shrink-0 items-center">
                <Marker slot={style} className="size-2" />
              </span>
              {style.label}
            </p>
          </div>
        )
      })}
    </div>
  )
}
