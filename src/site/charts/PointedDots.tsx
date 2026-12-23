import type { DotGrid, GroupLayout } from './dotLayout.ts'
import { columnStart, rowMiddle } from './dotLayout.ts'
import { FilledDots, RingDots } from './PointColumn.tsx'
import type { PointedReading } from './pointedReading.ts'

const pointedColor = 'var(--color-accent)'
const guideDotShare = 0.3

type PointedProps = { grid: DotGrid; layout: GroupLayout; reading: PointedReading }

export function PointedGuides({ grid, layout, reading }: PointedProps) {
  const { row, highestRow } = reading
  const { pitch, rowPitch, columns, rows } = grid
  const dots = layout.dotsPerPoint
  const x = columnStart(reading, layout)
  const middle = (x + dots / 2) * pitch
  const levelTop = rowMiddle(row, grid)
  const guide = {
    fill: 'none',
    strokeLinecap: 'round',
    strokeWidth: pitch * guideDotShare,
    className: 'stroke-accent',
  } as const
  return (
    <g data-pointed-guides="" className="pointer-events-none">
      {highestRow < rows ? (
        <path
          {...guide}
          strokeDasharray={`0 ${rowPitch}`}
          d={`M${middle} ${rowMiddle(highestRow + 1, grid)}V${rowMiddle(rows, grid) - 0.01}`}
        />
      ) : null}
      {x + dots < columns ? (
        <path
          {...guide}
          strokeDasharray={`0 ${pitch}`}
          d={`M${(x + dots + 0.5) * pitch} ${levelTop}H${(columns - 0.5) * pitch + 0.01}`}
        />
      ) : null}
    </g>
  )
}

export function PointedDots({ grid, layout, reading }: PointedProps) {
  const { row, mark } = reading
  const span = {
    x: columnStart(reading, layout),
    dots: layout.dotsPerPoint,
    from: row - 1,
    to: row,
  }
  return (
    <g data-pointed-dot="" className="pointer-events-none">
      {mark === 'ring' ? (
        <RingDots grid={grid} span={span} stroke={pointedColor} />
      ) : (
        <FilledDots grid={grid} span={span} stroke={pointedColor} isZero={mark === 'small'} />
      )}
    </g>
  )
}
