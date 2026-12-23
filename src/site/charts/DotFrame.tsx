import type { ReactNode } from 'react'
import { formatValue } from '../../analysis/formatValue.ts'
import { marksOf } from './axisLabels.ts'
import type { AxisRange } from './axisRange.ts'
import type { ChartLook, ReferenceLine, ValueAxis } from './chartTypes.ts'
import type { DotGrid } from './dotLayout.ts'
import { shareOnAxis } from './dotLayout.ts'

const fieldDotShare = 0.24
const labelHeightPx = 14

const labelLook =
  'pointer-events-none absolute left-full ml-2 -translate-y-1/2 text-xs leading-none whitespace-nowrap'

export const axisGapPx = 4

type AxisLine = ReferenceLine & { isMark: boolean }

export function FieldDots({ grid: { pitch, rowPitch, columns, rows } }: { grid: DotGrid }) {
  const field = Array.from(
    { length: columns },
    (_, column) => `M${(column + 0.5) * pitch} ${rowPitch / 2}V${(rows - 0.5) * rowPitch + 0.01}`,
  ).join('')
  return (
    <path
      d={field}
      fill="none"
      strokeLinecap="round"
      strokeWidth={pitch * fieldDotShare}
      strokeDasharray={`0 ${rowPitch}`}
      className="stroke-line-strong/75"
    />
  )
}

export function MarkLine({ width, top }: { width: number; top: number }) {
  return (
    <line
      x2={width}
      y1={top}
      y2={top}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeDasharray="0 4"
      className="stroke-ink-muted"
    />
  )
}

export type PointedLevel = { top: number; text: string }

type DotFrameProps = {
  grid: DotGrid
  axis: ValueAxis
  range: AxisRange
  look: ChartLook
  pointedLevel: PointedLevel | null
  children: ReactNode
}

export function DotFrame({ grid, axis, range, look, pointedLevel, children }: DotFrameProps) {
  const { width, height } = grid
  const topOf = (value: number) => height * (1 - shareOnAxis(value, axis.kind, range))
  const marks = marksOf(look).filter(({ value }) => value >= range.min && value <= range.max)
  const lines: readonly AxisLine[] = [
    ...range.ticks
      .filter((tick) =>
        marks.every(({ value }) => Math.abs(topOf(value) - topOf(tick)) >= labelHeightPx),
      )
      .map((tick) => ({ value: tick, label: formatValue(tick, axis.unit), isMark: false })),
    ...marks.map((mark) => ({ ...mark, isMark: true })),
  ]
  const labels = lines
    .map(({ value, label }) => ({
      value,
      label,
      top: value === range.min ? height + axisGapPx : topOf(value),
    }))
    .filter(({ top }) => pointedLevel === null || Math.abs(top - pointedLevel.top) >= labelHeightPx)
  return (
    <div className="relative">
      <svg
        aria-hidden="true"
        width={width}
        height={height}
        className="block overflow-visible bg-canvas forced-color-adjust-none"
      >
        <FieldDots grid={grid} />
        {lines.map(({ value, isMark }) =>
          isMark || value === range.min ? null : (
            <line
              key={value}
              x2={width}
              y1={topOf(value)}
              y2={topOf(value)}
              strokeDasharray="4 3"
              className="stroke-line-strong"
            />
          ),
        )}
        {children}
        {marks.map(({ value }) => (
          <MarkLine key={value} width={width} top={topOf(value)} />
        ))}
      </svg>
      {labels.map(({ value, label, top }) => (
        <span
          key={value}
          aria-hidden="true"
          className={`${labelLook} text-ink-muted`}
          style={{ top }}
        >
          {label}
        </span>
      ))}
      {pointedLevel === null ? null : (
        <span
          aria-hidden="true"
          className={`${labelLook} font-bold text-accent`}
          style={{ top: pointedLevel.top }}
        >
          {pointedLevel.text}
        </span>
      )}
    </div>
  )
}
