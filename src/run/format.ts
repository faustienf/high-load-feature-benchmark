const wholeFormat = new Intl.NumberFormat('en-US')
const fineFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })

export function formatWhole(value: number) {
  return wholeFormat.format(value)
}

export function formatFine(value: number) {
  return fineFormat.format(value)
}

export function formatMs(value: number | null) {
  return value === null ? 'n/a' : `${fineFormat.format(value)} ms`
}

export function formatPercent(value: number) {
  return `${fineFormat.format(value)}%`
}
