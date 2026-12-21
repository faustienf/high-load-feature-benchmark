import type { PaletteSlot } from './slots.ts'

type SlotLook = Pick<PaletteSlot, 'color'>

type MarkProps = {
  slot: SlotLook
  className?: string
}

const blockCellLook = 'size-2 forced-color-adjust-none'

export function Marker({ slot, className }: MarkProps) {
  return (
    <span
      aria-hidden="true"
      className={`inline-grid place-items-center ${className ?? 'size-3.5 shrink-0'}`}
    >
      <span className={blockCellLook} style={{ backgroundColor: slot.color }} />
    </span>
  )
}

export function SeriesKey({ slot, className }: MarkProps) {
  return (
    <span
      aria-hidden="true"
      className={`relative inline-grid place-items-center ${className ?? 'h-3.5 w-6 shrink-0'}`}
    >
      <span
        className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 forced-color-adjust-none"
        style={{ backgroundColor: slot.color }}
      />
      <span className={`relative ${blockCellLook}`} style={{ backgroundColor: slot.color }} />
    </span>
  )
}
