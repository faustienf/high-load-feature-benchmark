import type { ReactNode } from 'react'
import type { MarkerShape, PaletteSlot } from './slots.ts'

type SlotLook = Pick<PaletteSlot, 'color' | 'marker'>

const strokedShapes: ReadonlySet<MarkerShape> = new Set(['cross', 'crossRot', 'star'])

const plus = 'M8 2.5v11M2.5 8h11'
const times = 'M4.1 4.1l7.8 7.8M11.9 4.1l-7.8 7.8'

const outlines: Readonly<Record<MarkerShape, ReactNode>> = {
  circle: <circle cx="8" cy="8" r="5" />,
  rect: <rect x="3.5" y="3.5" width="9" height="9" />,
  triangle: <path d="M8 2.75 13.5 12.75h-11Z" />,
  rectRot: <path d="M8 2 14 8 8 14 2 8Z" />,
  star: <path d={`${plus}${times}`} />,
  crossRot: <path d={times} />,
  rectRounded: <rect x="3.5" y="3.5" width="9" height="9" rx="2.5" />,
  cross: <path d={plus} />,
}

function paintOf({ color, marker }: SlotLook) {
  if (strokedShapes.has(marker.shape)) {
    return { fill: 'none', stroke: color, strokeWidth: 2, strokeLinecap: 'round' } as const
  }
  return marker.isHollow
    ? { fill: 'var(--color-chart-surface)', stroke: color, strokeWidth: 1.75 }
    : { fill: color, stroke: color, strokeWidth: 1 }
}

export function Marker({ slot, className }: { slot: SlotLook; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={className ?? 'size-3.5 shrink-0'}>
      <g {...paintOf(slot)}>{outlines[slot.marker.shape]}</g>
    </svg>
  )
}

export function SeriesKey({ slot, className }: { slot: SlotLook; className?: string }) {
  return (
    <svg viewBox="0 0 28 16" aria-hidden="true" className={className ?? 'h-3.5 w-6 shrink-0'}>
      <path d="M1 8h26" stroke={slot.color} strokeWidth="2" />
      <g transform="translate(6 0)" {...paintOf(slot)}>
        {outlines[slot.marker.shape]}
      </g>
    </svg>
  )
}
