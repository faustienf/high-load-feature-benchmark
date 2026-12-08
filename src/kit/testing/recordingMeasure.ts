import { countDerive } from '../../core/derive.ts'
import type { ComponentKind } from '../../core/types.ts'
import type { CommitFlags, SceneMeasure } from '../../harness/measure.ts'

export type RecordedCommit = { kind: ComponentKind; key: string; view: unknown } & CommitFlags

export type RecordingMeasure = SceneMeasure & {
  readonly commits: RecordedCommit[]
  readonly forgotten: string[]
}

export function createRecordingMeasure(): RecordingMeasure {
  const commits: RecordedCommit[] = []
  const forgotten: string[] = []
  return {
    commits,
    forgotten,
    derive: countDerive(() => {}),
    deriveRunner: (_, compute) => compute(),
    deferred: { capture: (callback) => callback },
    isHighlighting: false,
    runSideEffect() {},
    recordCommit(kind, key, view, flags) {
      commits.push({ kind, key, view, ...flags })
    },
    forgetView(kind, key) {
      forgotten.push(`${kind}[${key}]`)
    },
    markMountStart() {},
  }
}
