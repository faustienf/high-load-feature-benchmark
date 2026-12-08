import { useLayoutEffect, useRef } from 'react'
import type { RefObject } from 'react'
import { shallowEqual } from '../../core/shallowEqual.ts'
import type { ComponentKind, Views } from '../../core/types.ts'
import { singleViewKey } from '../../core/views.ts'
import type { CommitFlags, SceneMeasure } from '../../harness/measure.ts'
import { flashCommit } from '../highlight.ts'
import { useScene } from './SceneContext.ts'

const notCommitted: unique symbol = Symbol('not committed')

type LastView<View> = View | typeof notCommitted

const unflashedKinds: ReadonlySet<ComponentKind> = new Set(['board', 'appComponent'])

export function classifyCommit<View>(lastView: LastView<View>, view: View): CommitFlags {
  if (lastView === notCommitted) return { isMount: true, isWasted: false }
  return { isMount: false, isWasted: shallowEqual(lastView, view) }
}

function shouldFlash(measure: SceneMeasure, kind: ComponentKind) {
  return measure.isHighlighting && !unflashedKinds.has(kind)
}

export function useBenchRender<Kind extends ComponentKind>(
  kind: Kind,
  view: Views[Kind],
  key: string = singleViewKey,
): RefObject<HTMLDivElement | null> {
  const { measure } = useScene()
  const rootRef = useRef<HTMLDivElement | null>(null)
  const lastViewRef = useRef<LastView<Views[Kind]>>(notCommitted)

  useLayoutEffect(() => {
    const flags = classifyCommit(lastViewRef.current, view)
    lastViewRef.current = view
    measure.recordCommit(kind, key, view, flags)
    if (rootRef.current !== null && shouldFlash(measure, kind)) {
      flashCommit(rootRef.current, flags.isWasted)
    }
  })

  useLayoutEffect(() => () => measure.forgetView(kind, key), [measure, kind, key])

  return rootRef
}
