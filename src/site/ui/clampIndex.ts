export function clampIndex(index: number, count: number) {
  return Math.min(Math.max(index, 0), count - 1)
}
