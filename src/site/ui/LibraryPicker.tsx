import { useEffect, useId, useRef } from 'react'
import { Marker } from '../palette/Marker.tsx'
import { technologyStyle } from '../palette/palette.ts'
import { checkedLook, labelFocusLook } from './choiceLooks.ts'
import { revealChecked } from './revealChecked.ts'
import { ScrollLane } from './ScrollLane.tsx'

type LibraryPickerProps = {
  label: string
  technologies: readonly string[]
  value: string
  onChange: (technology: string) => void
}

export function LibraryPicker({ label, technologies, value, onChange }: LibraryPickerProps) {
  const name = useId()
  const contentRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (contentRef.current !== null) revealChecked(contentRef.current)
  }, [value])

  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">{label}</legend>
      <ScrollLane className="-mx-1 sm:mx-0 sm:overflow-visible sm:[mask-image:none]">
        <div ref={contentRef} className="flex w-max gap-2 p-1 sm:w-auto sm:flex-wrap sm:p-0">
          {technologies.map((technology) => (
            <label
              key={technology}
              data-tech={technology}
              className={`control-frame inline-flex min-h-9 cursor-pointer items-center gap-1.5 fill-inset px-2 text-[0.8125rem] whitespace-nowrap text-ink-muted select-none hover:bg-surface-raised hover:text-ink hover:[--frame-color:var(--color-ink-muted)] sm:text-sm ${checkedLook} ${labelFocusLook}`}
            >
              <input
                type="radio"
                name={name}
                value={technology}
                checked={technology === value}
                onChange={() => onChange(technology)}
                className="sr-only"
              />
              <Marker
                slot={technologyStyle(technology)}
                className="size-4 shrink-0 bg-chart-surface p-0.5"
              />
              {technologyStyle(technology).label}
            </label>
          ))}
        </div>
      </ScrollLane>
    </fieldset>
  )
}
