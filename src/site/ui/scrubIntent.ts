export const scrubThresholdPx = 8

export type ScrubIntent = 'undecided' | 'scrub' | 'scroll'

export function scrubIntentOf(deltaX: number, deltaY: number): ScrubIntent {
  const across = Math.abs(deltaX)
  const along = Math.abs(deltaY)
  if (along > scrubThresholdPx && along >= across) return 'scroll'
  return across >= scrubThresholdPx ? 'scrub' : 'undecided'
}
