import {
  expectSideEffectRuns,
  listSideEffectMismatches,
  sumExpectedRuns,
} from '../../core/sideEffects.ts'
import { replayEvents } from '../../core/state.ts'
import type { DerivedName, Schedule, State } from '../../core/types.ts'
import type { ActualVsReference } from '../../results/passTypes.ts'

export type ValidationPoint =
  | { kind: 'checkpoint'; index: number; atMs: number }
  | { kind: 'final' }
  | { kind: 'replay'; delivered: number }

export const keptMismatches = 100

export type MismatchLog = {
  add(messages: readonly string[]): void
  count(): number
  kept(): string[]
}

export function createMismatchLog(): MismatchLog {
  const head: string[] = []
  let total = 0
  return {
    add(messages) {
      total += messages.length
      for (const message of messages) if (head.length < keptMismatches) head.push(message)
    },
    count: () => total,
    kept: () => head.slice(),
  }
}

export function endStateOf(
  schedule: Pick<Schedule, 'initialState' | 'finalState' | 'events'>,
  deliveredCount: number,
): { state: State; point: ValidationPoint } {
  if (deliveredCount >= schedule.events.length) {
    return { state: schedule.finalState, point: { kind: 'final' } }
  }
  return {
    state: replayEvents(schedule.initialState, schedule.events, deliveredCount),
    point: { kind: 'replay', delivered: deliveredCount },
  }
}

export function checkSideEffects(
  schedule: Pick<Schedule, 'sideEffects' | 'events'>,
  deliveredCount: number,
  readRuns: (sideEffectId: number) => number,
): { reference: number; mismatches: string[] } {
  const delivered = schedule.events.slice(0, deliveredCount).map(({ event }) => event)
  const expectations = expectSideEffectRuns(schedule.sideEffects, delivered)
  return {
    reference: sumExpectedRuns(expectations),
    mismatches: listSideEffectMismatches(expectations, readRuns),
  }
}

export function listNeverRecomputed(
  recomputes: Readonly<Record<DerivedName, ActualVsReference>>,
): string[] {
  return Object.entries(recomputes)
    .filter(([, { actual, reference }]) => actual === 0 && reference > 0)
    .map(([name, { reference }]) => `${name} was never recomputed (expected ${reference} times)`)
}

export function describeDispatchFailure(index: number, type: string, error: unknown) {
  return `event ${index} (${type}) threw during dispatch: ${String(error)}`
}
