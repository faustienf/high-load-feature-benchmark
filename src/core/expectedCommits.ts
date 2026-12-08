import { recordFromKeys } from './recordFromKeys.ts'
import { applyEvent } from './state.ts'
import { componentKinds } from './types.ts'
import type { ComponentKind, Schedule } from './types.ts'
import { createViewDiff } from './viewDiff.ts'

export type CommitCounts = { mounts: number; renders: number }

export type ExpectedCommits = { readonly [Kind in ComponentKind]: CommitCounts }

export function expectCommits(
  schedule: Pick<Schedule, 'initialState' | 'events'>,
  scale: number,
  delivered = schedule.events.length,
): ExpectedCommits {
  const counts = recordFromKeys(componentKinds, (): CommitCounts => ({ mounts: 0, renders: 0 }))
  const diff = createViewDiff(schedule.initialState, scale)
  let state = schedule.initialState
  for (const { event } of schedule.events.slice(0, delivered)) {
    state = applyEvent(state, event)
    for (const { kind, change } of diff.apply(state, event)) {
      if (change === 'mount') counts[kind].mounts += 1
      if (change === 'render') counts[kind].renders += 1
    }
  }
  return counts
}

export function sumCommits(expected: ExpectedCommits): CommitCounts {
  return componentKinds.reduce(
    (total, kind) => ({
      mounts: total.mounts + expected[kind].mounts,
      renders: total.renders + expected[kind].renders,
    }),
    { mounts: 0, renders: 0 },
  )
}
