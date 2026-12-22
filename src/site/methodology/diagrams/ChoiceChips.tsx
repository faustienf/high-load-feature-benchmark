import { useId } from 'react'
import { checkedLook, labelFocusLook } from '../../ui/choiceLooks.ts'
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
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => (
        <label
          key={option.value}
          className={`control-frame inline-flex min-h-9 cursor-pointer items-center fill-inset px-2.5 text-[0.8125rem] whitespace-nowrap text-ink-muted select-none hover:bg-surface-raised hover:text-ink hover:[--frame-color:var(--color-ink-muted)] sm:text-sm ${checkedLook} ${labelFocusLook}`}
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
