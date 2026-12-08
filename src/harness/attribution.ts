export type CommitAttribution = {
  openProbeWindow(): void
  closeProbeWindow(): void
  enterDeferredSpan(): void
  leaveDeferredSpan(): void
  start(): void
  noteCommit(): void
  readUnattributed(): number
  reset(): void
}

export function createCommitAttribution(): CommitAttribution {
  let openProbes = 0
  let openSpans = 0
  let isCounting = false
  let unattributed = 0

  return {
    openProbeWindow() {
      openProbes += 1
    },
    closeProbeWindow() {
      openProbes = Math.max(0, openProbes - 1)
    },
    enterDeferredSpan() {
      openSpans += 1
    },
    leaveDeferredSpan() {
      openSpans = Math.max(0, openSpans - 1)
    },
    start() {
      isCounting = true
    },
    noteCommit() {
      if (isCounting && openProbes === 0 && openSpans === 0) unattributed += 1
    },
    readUnattributed: () => unattributed,
    reset() {
      unattributed = 0
    },
  }
}
