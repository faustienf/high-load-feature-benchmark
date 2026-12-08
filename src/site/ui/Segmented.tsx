import { useId } from 'react'
import type { ReactNode } from 'react'

export type SegmentedOption<Value extends string | number> = {
  value: Value
  label: ReactNode
  isDisabled?: boolean
}

type SegmentedProps<Value extends string | number> = {
  label: string
  options: readonly SegmentedOption<Value>[]
  value: Value
  onChange: (value: Value) => void
  prefix?: ReactNode
  isFullWidth?: boolean
  segmentClassName?: string
}

export function Segmented<Value extends string | number>({
  label,
  options,
  value,
  onChange,
  prefix,
  isFullWidth = false,
  segmentClassName = 'min-w-11 px-3',
}: SegmentedProps<Value>) {
  const name = useId()
  const segmentSize = isFullWidth ? 'min-w-11 flex-auto px-1' : segmentClassName
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`${isFullWidth ? 'flex w-full' : 'inline-flex'} shrink-0 items-center rounded-lg bg-surface-raised p-0.5 ring-1 ring-line ring-inset`}
    >
      {prefix === undefined ? null : (
        <span aria-hidden="true" className="px-2 text-xs font-medium text-ink-muted">
          {prefix}
        </span>
      )}
      {options.map((option) => (
        <label
          key={option.value}
          className={`grid min-h-11 cursor-pointer place-items-center rounded-md text-sm font-medium whitespace-nowrap text-ink-muted select-none has-checked:bg-surface has-checked:text-ink has-checked:ring-1 has-checked:ring-line-strong has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-focus has-disabled:cursor-not-allowed has-disabled:opacity-40 ${segmentSize}`}
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={option.value === value}
            disabled={option.isDisabled}
            onChange={() => onChange(option.value)}
            className="sr-only"
          />
          {option.label}
        </label>
      ))}
    </div>
  )
}
