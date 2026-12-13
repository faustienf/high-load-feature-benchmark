import { heatChipFor } from './heat.ts'

const chipSizes = {
  main: 'inline-grid min-w-11 px-1.5',
  small: 'inline-grid min-w-10 px-1 text-xs',
  row: 'grid h-5 text-xs',
} as const

type SeverityChipProps = {
  printed: string | null
  size: keyof typeof chipSizes
}

export function SeverityChip({ printed, size }: SeverityChipProps) {
  if (printed === null) {
    return (
      <span
        className={`place-items-center text-ink-muted ring-1 ring-line-strong ring-inset ${chipSizes[size]}`}
      >
        –
      </span>
    )
  }
  return (
    <span
      className={`place-items-center font-bold ${chipSizes[size]}`}
      style={heatChipFor(printed)}
    >
      {printed}
    </span>
  )
}
