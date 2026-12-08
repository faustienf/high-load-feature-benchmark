import { recordFromKeys } from '../core/recordFromKeys.ts'
import type { CommitAttribution } from './attribution.ts'
import type { RunnerHost } from './host.ts'

export type CostOwner = 'board' | 'app' | 'filterSort'

export const costOwners: readonly CostOwner[] = ['board', 'app', 'filterSort']

export type DeferredWork = { capture(callback: () => void): () => void }

export type DeferredTotals = { total: number; byOwner: Record<CostOwner, number> }

export type DeferredLedger = {
  readonly work: DeferredWork
  setOwner(owner: CostOwner | null): void
  read(): DeferredTotals
  reset(): void
}

function zeroByOwner(): Record<CostOwner, number> {
  return recordFromKeys(costOwners, () => 0)
}

export function createDeferredLedger(
  host: Pick<RunnerHost, 'now' | 'queueMicrotask'>,
  attribution: Pick<CommitAttribution, 'enterDeferredSpan' | 'leaveDeferredSpan'>,
): DeferredLedger {
  let activeOwner: CostOwner | null = null
  let spentMs = 0
  let spentByOwner = zeroByOwner()

  function credit(owner: CostOwner | null, spanMs: number) {
    spentMs += spanMs
    if (owner !== null) spentByOwner[owner] += spanMs
  }

  function capture(callback: () => void) {
    const owner = activeOwner
    return () => {
      const spanStart = host.now()
      attribution.enterDeferredSpan()
      try {
        callback()
      } finally {
        host.queueMicrotask(() => {
          credit(owner, host.now() - spanStart)
          attribution.leaveDeferredSpan()
        })
      }
    }
  }

  return {
    work: { capture },
    setOwner(owner) {
      activeOwner = owner
    },
    read: () => ({ total: spentMs, byOwner: { ...spentByOwner } }),
    reset() {
      spentMs = 0
      spentByOwner = zeroByOwner()
    },
  }
}
