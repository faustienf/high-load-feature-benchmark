// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { getAppSize } from '../../core/appLoad.ts'
import type { Views } from '../../core/types.ts'
import { createRecordingMeasure } from '../testing/recordingMeasure.ts'
import type { RecordingMeasure } from '../testing/recordingMeasure.ts'
import { renderInDocument } from '../testing/renderInDocument.ts'
import { sceneComponentsFor } from './sceneComponents.ts'
import { SceneContext } from './SceneContext.ts'
import { classifyCommit, useBenchRender } from './useBenchRender.ts'

function KeyedProbe({ view }: { view: Views['leaderboardRow'] }) {
  const rootRef = useBenchRender('leaderboardRow', view, String(view.id))
  return <div ref={rootRef}>{view.name}</div>
}

function SingleProbe({ view }: { view: Views['badge'] }) {
  const rootRef = useBenchRender('badge', view)
  return <div ref={rootRef}>{view.unread}</div>
}

function NullProbe() {
  const rootRef = useBenchRender('board', null)
  return <div ref={rootRef} />
}

function inScene(measure: RecordingMeasure, children: React.ReactNode) {
  const value = { measure, components: sceneComponentsFor(), app: getAppSize(1) }
  return <SceneContext.Provider value={value}>{children}</SceneContext.Provider>
}

function rowOf(score: number): Views['leaderboardRow'] {
  return { id: 7, rank: 1, name: 'Kamira', score }
}

describe('classifyCommit', () => {
  it('treats a null view as a committed view, not as the first commit', () => {
    expect(classifyCommit(null, null)).toEqual({ isMount: false, isWasted: true })
    expect(classifyCommit(null, { unread: 1 })).toEqual({ isMount: false, isWasted: false })
  })

  it('compares the last view with the next one shallowly', () => {
    expect(classifyCommit(rowOf(3), rowOf(3))).toEqual({ isMount: false, isWasted: true })
    expect(classifyCommit(rowOf(3), rowOf(4))).toEqual({ isMount: false, isWasted: false })
  })
})

describe('useBenchRender', () => {
  it('records a mount, then renders, and marks a render with an equal view as wasted', () => {
    const measure = createRecordingMeasure()
    const tree = renderInDocument(inScene(measure, <KeyedProbe view={rowOf(10)} />))
    tree.update(inScene(measure, <KeyedProbe view={rowOf(12)} />))
    tree.update(inScene(measure, <KeyedProbe view={rowOf(12)} />))
    expect(measure.commits).toEqual([
      { kind: 'leaderboardRow', key: '7', view: rowOf(10), isMount: true, isWasted: false },
      { kind: 'leaderboardRow', key: '7', view: rowOf(12), isMount: false, isWasted: false },
      { kind: 'leaderboardRow', key: '7', view: rowOf(12), isMount: false, isWasted: true },
    ])
    expect(measure.forgotten).toEqual([])
    tree.unmount()
    expect(measure.forgotten).toEqual(['leaderboardRow[7]'])
  })

  it('keys single components as single', () => {
    const measure = createRecordingMeasure()
    const tree = renderInDocument(inScene(measure, <SingleProbe view={{ unread: 1 }} />))
    tree.unmount()
    expect(measure.commits.map(({ kind, key }) => `${kind}[${key}]`)).toEqual(['badge[single]'])
    expect(measure.forgotten).toEqual(['badge[single]'])
  })

  it('records a mount for a component whose view is null', () => {
    const measure = createRecordingMeasure()
    const tree = renderInDocument(inScene(measure, <NullProbe />))
    tree.update(inScene(measure, <NullProbe />))
    tree.unmount()
    expect(measure.commits.map(({ isMount, isWasted }) => ({ isMount, isWasted }))).toEqual([
      { isMount: true, isWasted: false },
      { isMount: false, isWasted: true },
    ])
  })

  it('fails loudly outside a scene', () => {
    expect(() => renderInDocument(<SingleProbe view={{ unread: 1 }} />)).toThrow(
      /outside SceneRoot/,
    )
  })
})
