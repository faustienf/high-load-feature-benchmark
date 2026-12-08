import { useId } from 'react'
import type { SegmentedOption } from '../../ui/Segmented.tsx'

type ChoiceChipsProps<Value extends string | number> = {
  label: string
  options: readonly SegmentedOption<Value>[]
  value: Value
  onChange: (value: Value) => void
}

export function ChoiceChips<Value extends string | number>({
  label,
  options,
  value,
  onChange,
}: ChoiceChipsProps<Value>) {
  const name = useId()
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((option) => (
        <label
          key={option.value}
          className="inline-flex min-h-9 cursor-pointer items-center rounded-full border border-line px-3 text-[0.8125rem] whitespace-nowrap text-ink-muted select-none hover:text-ink has-checked:border-ink-muted has-checked:bg-surface-raised has-checked:font-medium has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus sm:text-sm"
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
            className="sr-only"
          />
          {option.label}
        </label>
      ))}
    </div>
  )
}
