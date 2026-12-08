import type { DeferredWork } from '../../harness/measure.ts'

export const mostCapturedRunsBetweenEvents = 10_000

export type ActRunner = (work: () => void) => boolean

export type CapturedLibraryWork = {
  readonly deferred: DeferredWork
  runUntilSettled(runInAct: ActRunner): void
  close(): void
}

export function captureLibraryWork(measured: DeferredWork): CapturedLibraryWork {
  const pending = new Set<() => void>()
  let isClosed = false
  return {
    deferred: {
      capture(callback) {
        const timed = measured.capture(callback)
        function runOnce() {
          if (pending.delete(runOnce)) timed()
        }
        if (!isClosed) pending.add(runOnce)
        return runOnce
      },
    },
    runUntilSettled(runInAct) {
      let runs = 0
      function runPass() {
        for (const run of pending) {
          runs += 1
          if (runs > mostCapturedRunsBetweenEvents) {
            throw new Error(
              `work captured with deferred.capture scheduled more work ${mostCapturedRunsBetweenEvents} times without settling`,
            )
          }
          run()
        }
      }
      let isPending = pending.size > 0
      while (isPending) isPending = runInAct(runPass) && pending.size > 0
    },
    close() {
      isClosed = true
      pending.clear()
    },
  }
}
