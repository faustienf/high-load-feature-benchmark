const noBreakSpace = '\u00a0'

export function unbrokenTerms(working: string) {
  return working
    .replaceAll(/\([^)]*\)/g, (group) => group.replaceAll(' ', noBreakSpace))
    .replaceAll(/([+÷−=]) /g, `$1${noBreakSpace}`)
}
