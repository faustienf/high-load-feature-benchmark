import { FieldDots, MarkLine } from './DotFrame.tsx'
import { dotGridOf, pitchPx } from './dotLayout.ts'
import type { DotGrid } from './dotLayout.ts'
import { FilledDots, otherScaleColor, otherScaleRingLook, RingDots } from './PointColumn.tsx'

export type SampleColumn = 'zero' | 'missing' | { filled: number; rings?: number }

type SampleDotsProps = { grid: DotGrid; x: number; column: SampleColumn; color?: string }

function SampleDots({ grid, x, column, color }: SampleDotsProps) {
  if (column === 'missing') return null
  const isZero = column === 'zero'
  const filled = isZero ? 1 : column.filled
  const rings = isZero ? 0 : (column.rings ?? 0)
  return (
    <>
      {filled === 0 ? null : (
        <FilledDots
          grid={grid}
          span={{ x, dots: 1, from: 0, to: filled }}
          stroke={color ?? otherScaleColor}
          isZero={isZero}
        />
      )}
      <RingDots
        grid={grid}
        span={{ x, dots: 1, from: filled, to: filled + rings }}
        stroke={color}
        className={color === undefined ? otherScaleRingLook : undefined}
      />
    </>
  )
}

type DotSampleProps = {
  rows: number
  columns: readonly SampleColumn[]
  lastColor?: string
}

export function DotSample({ rows, columns, lastColor }: DotSampleProps) {
  const grid = dotGridOf(columns.length * pitchPx, rows * pitchPx, columns.length)
  return (
    <svg
      aria-hidden="true"
      width={grid.width}
      height={grid.height}
      className="block shrink-0 bg-canvas forced-color-adjust-none"
    >
      <FieldDots grid={grid} />
      {columns.map((column, x) => (
        <SampleDots
          key={x}
          grid={grid}
          x={x}
          column={column}
          color={x === columns.length - 1 ? lastColor : undefined}
        />
      ))}
    </svg>
  )
}

const lineSampleWidthPx = 25
const lineSampleHeightPx = 6

export function MarkLineSample() {
  return (
    <svg
      aria-hidden="true"
      width={lineSampleWidthPx}
      height={lineSampleHeightPx}
      className="inline-block overflow-visible bg-canvas align-middle forced-color-adjust-none"
    >
      <MarkLine width={lineSampleWidthPx} top={lineSampleHeightPx / 2} />
    </svg>
  )
}
