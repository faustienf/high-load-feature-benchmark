import { useSyncExternalStore } from 'react'
import type { BenchState, RunErrorCode } from '../harness/protocol.ts'
import type { HarnessSummary, LiveSample, RunStatus } from '../harness/runner/createRunner.ts'

export type RunFailure = { code: RunErrorCode; message: string }

export type RunProgress = {
  readonly state: BenchState
  readonly sample: LiveSample | null
  readonly summary: HarnessSummary | null
  readonly status: RunStatus | null
  readonly failure: RunFailure | null
}

export type ProgressStore = {
  read(): RunProgress
  update(change: Partial<RunProgress>): void
  subscribe(listener: () => void): () => void
}

export function createProgressStore(state: BenchState): ProgressStore {
  let progress: RunProgress = { state, sample: null, summary: null, status: null, failure: null }
  const listeners = new Set<() => void>()
  return {
    read: () => progress,
    update(change) {
      progress = { ...progress, ...change }
      for (const listener of listeners) listener()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

export function useProgressValue<Value>(
  store: ProgressStore,
  select: (progress: RunProgress) => Value,
): Value {
  return useSyncExternalStore(store.subscribe, () => select(store.read()))
}
