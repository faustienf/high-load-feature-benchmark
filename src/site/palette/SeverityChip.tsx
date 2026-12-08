import { heatChipFor } from './heat.ts'

const chipSizes = {
  main: 'inline-grid min-w-11 rounded-md px-1.5',
  small: 'inline-grid min-w-10 rounded px-1 text-xs',
  row: 'grid h-5 rounded-sm text-xs',
} as const

type SeverityChipProps = {
  printed: string | null
  size: keyof typeof chipSizes
}

export function SeverityChip({ printed, size }: SeverityChipProps) {
  if (printed === null) {
    return (
      <span
        className={`place-items-center text-ink-muted ring-1 ring-line ring-inset ${chipSizes[size]}`}
      >
        –
      </span>
    )
  }
  return (
    <span
      className={`place-items-center font-semibold ring-1 ring-ink/15 ring-inset ${chipSizes[size]}`}
      style={heatChipFor(printed)}
    >
      {printed}
    </span>
  )
}
