import { SeriesKey } from '../palette/Marker.tsx'
import type { Palette } from '../palette/palette.ts'
import type { TechnologySelection } from '../state/technologyFilter.ts'
import { ScrollLane } from '../ui/ScrollLane.tsx'

type TechnologyChipsProps = {
  palette: Palette
  visible: TechnologySelection
  onToggle: (technology: string) => void
}

export function TechnologyChips({ palette, visible, onToggle }: TechnologyChipsProps) {
  return (
    <ScrollLane className="-ml-1 flex-1">
      <ul aria-label="Libraries on the page" className="flex w-max gap-1.5 p-1">
        {palette.styles.map((style) => {
          const isShown = visible.includes(style.technology)
          return (
            <li key={style.technology}>
              <button
                type="button"
                data-tech={style.technology}
                aria-pressed={isShown}
                onClick={() => onToggle(style.technology)}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-dashed border-line-strong px-3 text-sm whitespace-nowrap text-ink-muted aria-pressed:border-solid aria-pressed:border-line aria-pressed:bg-surface-raised aria-pressed:text-ink"
              >
                <SeriesKey slot={style} className={isShown ? undefined : 'h-3.5 w-6 opacity-35'} />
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
