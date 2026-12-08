export function relativeToFirst(values: readonly (number | null)[]): (number | null)[] {
  const base = values.find((value): value is number => value !== null && value > 0)
  return values.map((value) => (value === null || base === undefined ? null : value / base))
}
