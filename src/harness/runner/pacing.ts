import type { ScheduledEvent } from '../../core/types.ts'
import { sampleIntervalMs } from './sampleWindow.ts'

export type RunPacing = 'realtime' | 'drain'

export const lateLimitMs = 5000
export const checkpointPauseMs = 300
export const finishDelayMs = 300

export type DeliveryVerdict =
  | { kind: 'cutOff' }
  | { kind: 'pause' }
  | { kind: 'wait'; delayMs: number }
  | { kind: 'deliver'; lagMs: number }

export type DeliveryInput = {
  pacing: RunPacing
  hasDeadline: boolean
  nowMs: number
  scheduleStartMs: number
  durationMs: number
  next: ScheduledEvent
  isCheckpointDue: boolean
}

export function decideDelivery(input: DeliveryInput): DeliveryVerdict {
  const { nowMs, scheduleStartMs } = input
  const isLate = nowMs - scheduleStartMs > input.durationMs + lateLimitMs
  if (input.hasDeadline && isLate) return { kind: 'cutOff' }
  if (input.isCheckpointDue) return { kind: 'pause' }
  const lagMs = nowMs - (scheduleStartMs + input.next.atMs)
  if (input.pacing === 'realtime' && lagMs <= -1) return { kind: 'wait', delayMs: -lagMs }
  return { kind: 'deliver', lagMs }
}

export function delayUntil(scheduleStartMs: number, next: ScheduledEvent, nowMs: number) {
  const dueAt = scheduleStartMs + next.atMs
  return dueAt - nowMs
}

export function timerDelayOf(delayMs: number): number | null {
  return delayMs <= 0 ? null : Math.ceil(delayMs)
}

export type EndInput = {
  pacing: RunPacing
  isCutOff: boolean
  isFailed: boolean
  deliveredCount: number
  eventCount: number
  samplesTaken: number
  durationMs: number
}

export function isRunOver(input: EndInput) {
  const isStreamOver = input.isCutOff || input.isFailed || input.deliveredCount >= input.eventCount
  if (!isStreamOver) return false
  return input.pacing === 'drain' || input.samplesTaken * sampleIntervalMs >= input.durationMs
}
