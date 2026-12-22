export const blockCellsMask =
  'repeating-linear-gradient(to right, black 0 var(--meter-cell, 0.375rem), transparent var(--meter-cell, 0.375rem) var(--meter-pitch, 0.5rem))'

export function runBoxColors(isDetails: boolean) {
  return isDetails
    ? 'border-ink bg-select text-select-ink'
    : 'border-ink-muted bg-surface text-ink-muted'
}

export const blockRowsMask =
  'repeating-linear-gradient(to top, black 0 0.1875rem, transparent 0.1875rem 0.25rem)'
