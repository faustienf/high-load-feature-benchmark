import { Marker } from '../palette/Marker.tsx'
import type { Palette } from '../palette/palette.ts'
import type { TechnologySelection } from '../state/technologyFilter.ts'
import { checkPointLook, toggleLook } from '../ui/choiceLooks.ts'
import { ScrollLane } from '../ui/ScrollLane.tsx'

type TechnologyChipsProps = {
  palette: Palette
  visible: TechnologySelection
  onToggle: (technology: string) => void
}

export function TechnologyChips({ palette, visible, onToggle }: TechnologyChipsProps) {
  return (
    <ScrollLane className="-ml-1 flex-1 max-sm:hidden">
      <ul aria-label="Library filter" className="flex w-max gap-2 p-1">
        {palette.styles.map((style) => {
          const isShown = visible.includes(style.technology)
          return (
            <li key={style.technology}>
              <button
                type="button"
                data-tech={style.technology}
                aria-pressed={isShown}
                onClick={() => onToggle(style.technology)}
                className={`inline-flex min-h-11 items-center gap-1.5 px-2 text-sm whitespace-nowrap ${toggleLook}`}
              >
                <span aria-hidden="true" className={checkPointLook(isShown)} />
                <Marker
                  slot={style}
                  className={isShown ? undefined : 'size-3.5 shrink-0 opacity-40'}
                />
                <span className={isShown ? undefined : 'line-through decoration-ink-muted'}>
                  {style.label}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </ScrollLane>
  )
}
