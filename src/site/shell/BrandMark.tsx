const columns = [
  { x: 4, height: 1, look: 'fill-ink-muted' },
  { x: 14, height: 2, look: 'fill-ink' },
  { x: 24, height: 3, look: 'fill-accent' },
] as const

const rowCenters = [24, 14, 4] as const
const dotRadius = 4
const fieldDotRadius = 1.2

export function BrandMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" className="size-3.5 shrink-0">
      {columns.map(({ x, height, look }) =>
        rowCenters.map((y, row) => (
          <circle
            key={`${x} ${y}`}
            cx={x}
            cy={y}
            r={row < height ? dotRadius : fieldDotRadius}
            className={row < height ? look : 'fill-line-strong'}
          />
        )),
      )}
    </svg>
  )
}
