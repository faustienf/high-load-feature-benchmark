import { createHandlesContext, defineBindings, notImplemented } from '../../../../src/kit/tech.ts'
import type {
  CardData,
  FeatureStatus,
  Filter,
  PresenceCounts,
  SelectedDetails,
  SortKey,
  VisibleStats,
} from '../../../../src/kit/tech.ts'
import { createStubStore } from './store.ts'
import type { StubHandles } from './store.ts'

const { Provider, useHandles } = createHandlesContext<StubHandles>('StubHandles')

function usePresenceCounts(): PresenceCounts {
  useHandles()
  return notImplemented('usePresenceCounts')
}

function useTotalScore(): number {
  useHandles()
  return notImplemented('useTotalScore')
}

function useFollowedOnline(): number {
  useHandles()
  return notImplemented('useFollowedOnline')
}

function useVisibleStats(): VisibleStats {
  useHandles()
  return notImplemented('useVisibleStats')
}

function useUnread(): number {
  useHandles()
  return notImplemented('useUnread')
}

function useClock(): number {
  useHandles()
  return notImplemented('useClock')
}

function useFilterBar(): { filter: Filter; sort: SortKey } {
  useHandles()
  return notImplemented('useFilterBar')
}

function useVisibleIds(): readonly number[] {
  useHandles()
  return notImplemented('useVisibleIds')
}

function useCard(_id: number): CardData {
  useHandles()
  return notImplemented('useCard')
}

function useTopIds(): readonly number[] {
  useHandles()
  return notImplemented('useTopIds')
}

function useLeaderboardRow(_id: number): { name: string; score: number } {
  useHandles()
  return notImplemented('useLeaderboardRow')
}

function useSelected(): SelectedDetails | null {
  useHandles()
  return notImplemented('useSelected')
}

function useFeatureBucket(_featureId: number): number {
  useHandles()
  return notImplemented('useFeatureBucket')
}

function useFeatureStatus(_featureId: number): FeatureStatus {
  useHandles()
  return notImplemented('useFeatureStatus')
}

function useFeatureData(_featureId: number): number {
  useHandles()
  return notImplemented('useFeatureData')
}

const stubBindings = defineBindings({
  createStore: createStubStore,
  Provider,
  usePresenceCounts,
  useTotalScore,
  useFollowedOnline,
  useVisibleStats,
  useUnread,
  useClock,
  useFilterBar,
  useVisibleIds,
  useCard,
  useTopIds,
  useLeaderboardRow,
  useSelected,
  useFeatureBucket,
  useFeatureStatus,
  useFeatureData,
})

export default stubBindings
