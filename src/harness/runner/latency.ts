import type { Schedule } from '../../core/types.ts'
import type { LatencyPercentiles } from '../../results/passTypes.ts'

export function readUnreadCount(view: unknown): number | null {
  if (typeof view !== 'object' || view === null) return null
  const unread: unknown = Reflect.get(view, 'unread')
  return typeof unread === 'number' ? unread : null
}

export function unreadShownAtMs(
  schedule: Pick<Schedule, 'unreadAtMs' | 'initialState'>,
  shownUnread: number,
): number | undefined {
  const arrivals = shownUnread - schedule.initialState.unread
  return schedule.unreadAtMs[arrivals - 1]
}

function rankedAt(ascending: readonly number[], share: number) {
  const index = Math.min(ascending.length - 1, Math.floor(ascending.length * share))
  return ascending[index] ?? 0
}

export function summarizeLatencies(latencies: readonly number[]): LatencyPercentiles | null {
  if (latencies.length === 0) return null
  const ascending = latencies.toSorted((left, right) => left - right)
  return {
    p50: Math.round(rankedAt(ascending, 0.5)),
    p95: Math.round(rankedAt(ascending, 0.95)),
    max: Math.round(ascending.at(-1) ?? 0),
  }
}
