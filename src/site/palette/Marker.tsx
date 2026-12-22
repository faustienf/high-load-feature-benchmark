import type { PaletteSlot } from './slots.ts'

type SlotLook = Pick<PaletteSlot, 'color'>

type MarkerProps = {
  slot: SlotLook
  className?: string
}

export function Marker({ slot, className }: MarkerProps) {
  return (
    <span
      aria-hidden="true"
      className={`inline-grid place-items-center ${className ?? 'size-3.5 shrink-0'}`}
    >
      <span className="size-2 forced-color-adjust-none" style={{ backgroundColor: slot.color }} />
    </span>
  )
}
