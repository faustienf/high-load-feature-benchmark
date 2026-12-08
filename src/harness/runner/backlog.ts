import type { ScheduledEvent } from '../../core/types.ts'

export function countEventsDueBy(events: readonly ScheduledEvent[], elapsedMs: number) {
  let first = 0
  let pastEnd = events.length
  while (first < pastEnd) {
    const probe = (first + pastEnd) >>> 1
    const scheduled = events[probe]
    if (scheduled !== undefined && scheduled.atMs <= elapsedMs) first = probe + 1
    else pastEnd = probe
  }
  return first
}

export type BacklogInput = {
  events: readonly ScheduledEvent[]
  scheduleStartMs: number | null
  pausedSinceMs: number | null
  nowMs: number
  deliveredCount: number
}

export function measureBacklog(input: BacklogInput) {
  const { events, scheduleStartMs, pausedSinceMs, nowMs, deliveredCount } = input
  if (scheduleStartMs === null) return 0
  const heldBack = pausedSinceMs === null ? 0 : 1
  const due = countEventsDueBy(events, (pausedSinceMs ?? nowMs) - scheduleStartMs)
  return Math.max(0, due - deliveredCount - heldBack)
}
