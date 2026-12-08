import { useEffect, useId, useRef } from 'react'
import { Marker } from '../../palette/Marker.tsx'
import { technologyStyle } from '../../palette/palette.ts'
import { revealChecked } from '../../ui/revealChecked.ts'
import { ScrollLane } from '../../ui/ScrollLane.tsx'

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
        <div ref={contentRef} className="flex w-max gap-1.5 p-1 sm:w-auto sm:flex-wrap sm:p-0">
          {technologies.map((technology) => (
            <label
              key={technology}
              data-tech={technology}
              className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-line px-2.5 text-[0.8125rem] whitespace-nowrap text-ink-muted select-none hover:text-ink has-checked:border-ink-muted has-checked:bg-surface-raised has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus sm:text-sm"
            >
              <input
                type="radio"
                name={name}
                value={technology}
                checked={technology === value}
                onChange={() => onChange(technology)}
                className="sr-only"
              />
              <Marker slot={technologyStyle(technology)} className="size-3 shrink-0" />
              {technologyStyle(technology).label}
            </label>
          ))}
        </div>
      </ScrollLane>
    </fieldset>
  )
}
