import { recordFromKeys } from '../../core/recordFromKeys.ts'
import { appEventTypes } from '../../core/types.ts'
import type { EventType, ScheduledEvent } from '../../core/types.ts'
import { costOwners } from '../deferred.ts'
import type { CostOwner } from '../deferred.ts'
import { toHundredth } from '../rounding.ts'

export const costWindowLimitMs = 5000

export type CostWindow = { windowMs: number; eventsInside: number }

export type CostBucket = { events: number; timeMs: number }

export type CostBuckets = Record<CostOwner, CostBucket>

const appTypes: ReadonlySet<EventType> = new Set(appEventTypes)

export function isAppEventType(type: EventType) {
  return appTypes.has(type)
}

export function measureCostWindow(
  events: readonly ScheduledEvent[],
  durationMs: number,
): CostWindow {
  const windowMs = Math.min(costWindowLimitMs, durationMs)
  return { windowMs, eventsInside: events.filter((scheduled) => scheduled.atMs < windowMs).length }
}

export function costOwnerOf(scheduled: ScheduledEvent, windowMs: number): CostOwner | null {
  const { type } = scheduled.event
  if (type === 'filter' || type === 'sort') return 'filterSort'
  if (scheduled.atMs >= windowMs) return null
  return isAppEventType(type) ? 'app' : 'board'
}

export function createCostBuckets(): CostBuckets {
  return recordFromKeys(costOwners, (): CostBucket => ({ events: 0, timeMs: 0 }))
}

export function chargeBucket(bucket: CostBucket, timeMs: number, events: number) {
  bucket.timeMs += timeMs
  bucket.events += events
}

export function chargeDeferredDeltas(
  buckets: CostBuckets,
  current: Readonly<Record<CostOwner, number>>,
  folded: Readonly<Record<CostOwner, number>>,
) {
  for (const owner of costOwners) chargeBucket(buckets[owner], current[owner] - folded[owner], 0)
}

export function meanEventTimeMs(bucket: CostBucket) {
  return bucket.events === 0 ? null : toHundredth(bucket.timeMs / bucket.events)
}
