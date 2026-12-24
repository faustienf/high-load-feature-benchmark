import { useEffect, useRef } from 'react'
import { Marker } from '../palette/Marker.tsx'
import type { Palette } from '../palette/palette.ts'
import type { TechnologyFilter, TechnologySelection } from '../state/technologyFilter.ts'
import { Button } from '../ui/Button.tsx'
import { checkboxLook } from '../ui/choiceLooks.ts'
import { Sheet } from '../ui/Sheet.tsx'

export type FilterDialogProps = {
  palette: Palette
  visible: TechnologySelection
  filter: TechnologyFilter
  shownText: string
  openCount: number
}

export default function FilterDialog({
  palette,
  visible,
  filter,
  shownText,
  openCount,
}: FilterDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    if (openCount > 0) dialogRef.current?.showModal()
  }, [openCount])

  return (
    <Sheet
      dialogRef={dialogRef}
      title="Filter libraries"
      subtitle={shownText}
      footer={
        <Button variant="solid" onClick={() => dialogRef.current?.close()} className="w-full">
          Done
        </Button>
      }
    >
      <div className="flex flex-wrap gap-2 border-b border-line px-4 py-3">
        <Button size="compact" onClick={filter.showAll} className="-ml-[3px]">
          All
        </Button>
        <Button size="compact" onClick={filter.showNone}>
          None
        </Button>
        <Button size="compact" onClick={filter.invert}>
          Invert
        </Button>
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
        {palette.styles.map((style) => (
          <li
            key={style.technology}
            className="flex items-center gap-1 pr-1 hover:bg-surface-raised"
          >
            <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 px-2">
              <input
                type="checkbox"
                checked={visible.includes(style.technology)}
                onChange={() => filter.toggle(style.technology)}
                className={checkboxLook('large')}
              />
              <Marker slot={style} />
              <span className="truncate">{style.label}</span>
            </label>
            <Button
              variant="quiet"
              size="compact"
              aria-label={`Show only ${style.label}`}
              onClick={() => filter.showOnly(style.technology)}
            >
              Only
            </Button>
          </li>
        ))}
      </ul>
    </Sheet>
  )
}
