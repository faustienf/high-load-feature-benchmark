export function runBoxColors(isDetails: boolean) {
  return isDetails
    ? 'border-ink bg-select text-select-ink'
    : 'border-ink-muted bg-surface text-ink-muted'
}
