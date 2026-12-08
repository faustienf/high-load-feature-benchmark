// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import type { AppSize } from '../../core/appLoad.ts'
import type { ComponentKind } from '../../core/types.ts'
import type { TechnologyHooks } from '../tech.ts'
import { createRecordingMeasure } from '../testing/recordingMeasure.ts'
import { renderInDocument } from '../testing/renderInDocument.ts'
import { installHooks } from './activeHooks.ts'
import { sceneComponentsFor } from './sceneComponents.ts'
import { SceneContext } from './SceneContext.ts'

const extra = { leaked: 'not part of any view' }
const user = { id: 3, name: 'Lunavi', score: 120, presence: 'away' as const, ...extra }

const hooksWithExtraKeys: TechnologyHooks = {
  usePresenceCounts: () => ({ available: 1, away: 2, offline: 3, ...extra }),
  useTotalScore: () => 500,
  useFollowedOnline: () => 4,
  useVisibleStats: () => ({ count: 2, averageScore: 250, ...extra }),
  useUnread: () => 6,
  useClock: () => 75,
  useFilterBar: () => ({
    filter: { presence: 'available', minScore: 200, isFollowedOnly: false, ...extra },
    sort: 'name',
  }),
  useVisibleIds: () => [3, 4],
  useCard: () => ({ ...user, isFollowed: true, isSelected: false }),
  useTopIds: () => [4],
  useLeaderboardRow: () => ({ name: 'Rimake', score: 900, ...extra }),
  useSelected: () => ({ ...user, isFollowed: false }),
  useFeatureBucket: (featureId) => featureId,
  useFeatureStatus: () => 'ready',
  useFeatureData: () => 8,
}

const tinyApp: AppSize = { features: 150, components: 2, subscriptions: 10, sideEffects: 70 }

const expectedKeys: Readonly<Record<ComponentKind, readonly string[] | null>> = {
  board: null,
  presenceCounts: ['available', 'away', 'offline'],
  totalScore: ['value'],
  followedOnline: ['value'],
  visibleStats: ['averageScore', 'count'],
  filterBar: ['isFollowedOnly', 'minScore', 'presence', 'sort'],
  grid: ['0', '1'],
  card: ['id', 'isFollowed', 'isSelected', 'name', 'presence', 'score'],
  leaderboard: ['0'],
  leaderboardRow: ['id', 'name', 'rank', 'score'],
  selected: ['id', 'isFollowed', 'name', 'presence', 'score'],
  badge: ['unread'],
  clock: ['seconds'],
  appComponent: ['bucketA', 'bucketD', 'dataC', 'id', 'statusB', 'statusE'],
}

afterEach(() => {
  document.body.replaceChildren()
})

describe('tracked components', () => {
  it('build every view field by field, so extra keys from a technology never reach a view', () => {
    installHooks(hooksWithExtraKeys)
    const measure = createRecordingMeasure()
    const components = sceneComponentsFor()
    const Board = components.board
    renderInDocument(
      <SceneContext.Provider value={{ measure, components, app: tinyApp }}>
        <Board />
      </SceneContext.Provider>,
    )
    const kinds = new Set(measure.commits.map((commit) => commit.kind))
    expect([...kinds].sort()).toEqual(Object.keys(expectedKeys).sort())
    for (const { kind, view } of measure.commits) {
      const keys = view === null ? null : Object.keys(view as object).sort()
      expect(keys, kind).toEqual(expectedKeys[kind])
    }
  })

  it('reads the five app values from the features the core assigns to a component', () => {
    installHooks(hooksWithExtraKeys)
    const measure = createRecordingMeasure()
    const components = sceneComponentsFor()
    const Board = components.board
    renderInDocument(
      <SceneContext.Provider value={{ measure, components, app: tinyApp }}>
        <Board />
      </SceneContext.Provider>,
    )
    const appViews = measure.commits.filter((commit) => commit.kind === 'appComponent')
    expect(appViews.map((commit) => commit.view)).toEqual([
      { id: 0, bucketA: 0, statusB: 'ready', dataC: 8, bucketD: 3, statusE: 'ready' },
      { id: 1, bucketA: 5, statusB: 'ready', dataC: 8, bucketD: 8, statusE: 'ready' },
    ])
  })
})
