import type { DotGrid } from './dotLayout.ts'
import { rowMiddle } from './dotLayout.ts'

const dotShare = 0.78
const ringHoleShare = 0.4
const zeroDotShare = 0.42

export const otherScaleRingLook = 'stroke-part-3'
export const otherScaleColor = 'var(--color-ink-muted)'

type DotSpan = { x: number; dots: number; from: number; to: number }

function spanPath({ x, dots, from, to }: DotSpan, grid: DotGrid) {
  if (to <= from) return ''
  const bottom = rowMiddle(from + 1, grid)
  const top = rowMiddle(to, grid) - 0.01
  return Array.from(
    { length: dots },
    (_, dot) => `M${(x + dot + 0.5) * grid.pitch} ${bottom}V${top}`,
  ).join('')
}

function dotLineOf({ rowPitch }: DotGrid) {
  return { fill: 'none', strokeLinecap: 'round', strokeDasharray: `0 ${rowPitch}` } as const
}

type FilledDotsProps = { grid: DotGrid; span: DotSpan; stroke?: string; isZero?: boolean }

export function FilledDots({ grid, span, stroke, isZero = false }: FilledDotsProps) {
  return (
    <path
      {...dotLineOf(grid)}
      d={spanPath(span, grid)}
      stroke={stroke}
      strokeWidth={grid.pitch * (isZero ? zeroDotShare : dotShare)}
    />
  )
}

type RingDotsProps = { grid: DotGrid; span: DotSpan; stroke?: string; className?: string }

export function RingDots({ grid, span, stroke, className }: RingDotsProps) {
  const rings = spanPath(span, grid)
  if (rings === '') return null
  return (
    <>
      <path
        {...dotLineOf(grid)}
        d={rings}
        stroke={stroke}
        strokeWidth={grid.pitch * dotShare}
        className={className}
      />
      <path
        {...dotLineOf(grid)}
        d={rings}
        strokeWidth={grid.pitch * ringHoleShare}
        className="stroke-canvas"
      />
    </>
  )
}

type ColumnPaint = { stroke: string; zeroStroke: string; ringClass?: string }

type PointColumnProps = {
  grid: DotGrid
  x: number
  dots: number
  medianRow: number
  highestRow: number
  paint: ColumnPaint
}

export function PointColumn({ grid, x, dots, medianRow, highestRow, paint }: PointColumnProps) {
  const isZero = medianRow === 0
  const filledTo = Math.max(medianRow, 1)
  return (
    <>
      <FilledDots
        grid={grid}
        span={{ x, dots, from: 0, to: filledTo }}
        stroke={isZero ? paint.zeroStroke : paint.stroke}
        isZero={isZero}
      />
      <RingDots
        grid={grid}
        span={{ x, dots, from: filledTo, to: highestRow }}
        stroke={paint.ringClass === undefined ? paint.stroke : undefined}
        className={paint.ringClass}
      />
    </>
  )
}
