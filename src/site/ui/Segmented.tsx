import { useId } from 'react'
import type { ReactNode } from 'react'
import { checkedLook } from './choiceLooks.ts'

export type SegmentedOption<Value extends string | number> = {
  value: Value
  label: ReactNode
  isDisabled?: boolean
}

export type SegmentedSize = 'main' | 'compact'

const segmentHeights = {
  main: 'min-h-11',
  compact: 'min-h-7.5',
} as const satisfies Readonly<Record<SegmentedSize, string>>

type SegmentedProps<Value extends string | number> = {
  label: string
  options: readonly SegmentedOption<Value>[]
  value: Value
  onChange: (value: Value) => void
  prefix?: ReactNode
  isFullWidth?: boolean
  size?: SegmentedSize
  segmentClassName?: string
}

export function Segmented<Value extends string | number>({
  label,
  options,
  value,
  onChange,
  prefix,
  isFullWidth = false,
  size = 'main',
  segmentClassName = 'min-w-11 px-2.5',
}: SegmentedProps<Value>) {
  const name = useId()
  const segmentSize = isFullWidth
    ? 'min-w-11 flex-auto px-1 text-[0.8125rem] min-[25rem]:text-sm sm:flex-none sm:px-2.5'
    : `text-sm ${segmentClassName}`
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`${isFullWidth ? 'flex w-full sm:inline-flex sm:w-auto' : 'inline-flex'} bracket-frame shrink-0 items-stretch gap-px px-1 py-px`}
    >
      {prefix === undefined ? null : (
        <span aria-hidden="true" className="self-center px-2 text-xs text-ink-muted">
          {prefix}
        </span>
      )}
      {options.map((option) => (
        <label
          key={option.value}
          className={`grid ${segmentHeights[size]} cursor-pointer place-items-center fill-inset whitespace-nowrap text-ink-muted select-none hover:bg-surface-raised hover:text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-focus has-disabled:cursor-not-allowed has-disabled:opacity-40 ${checkedLook} ${segmentSize}`}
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
