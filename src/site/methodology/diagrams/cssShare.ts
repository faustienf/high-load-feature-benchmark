export function percentOf(share: number) {
  return `${Math.min(Math.max(share, 0), 1) * 100}%`
}
