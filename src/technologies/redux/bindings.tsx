import { shallowEqual, useSelector } from 'react-redux'
import { defineBindings } from '../../kit/tech.ts'
import type {
  CardData,
  FeatureStatus,
  Filter,
  PresenceCounts,
  SelectedDetails,
  SortKey,
  VisibleStats,
} from '../../kit/tech.ts'
import { useHandles } from './handles.ts'
import {
  cardOf,
  featureBucketOf,
  featureDataOf,
  featureStatusOf,
  selectClockSeconds,
  selectFilter,
  selectSort,
  selectUnread,
  standingOf,
} from './selectors.ts'
import type { RootState, Standing } from './selectors.ts'
import { createReduxStore } from './store.ts'
import { StoreProvider } from './StoreProvider.tsx'

function usePresenceCounts(): PresenceCounts {
  return useSelector(useHandles().derived.presenceCounts)
}

function useTotalScore(): number {
  return useSelector(useHandles().derived.totalScore)
}

function useFollowedOnline(): number {
  return useSelector(useHandles().derived.followedOnline)
}

function useVisibleStats(): VisibleStats {
  return useSelector(useHandles().derived.visibleStats)
}

function useUnread(): number {
  return useSelector(selectUnread)
}

function useClock(): number {
  return useSelector(selectClockSeconds)
}

function useFilterBar(): { filter: Filter; sort: SortKey } {
  const filter = useSelector(selectFilter)
  const sort = useSelector(selectSort)
  return { filter, sort }
}

function useVisibleIds(): readonly number[] {
  return useSelector(useHandles().derived.visibleIds)
}

function useCard(id: number): CardData {
  return useSelector((state: RootState) => cardOf(state, id), shallowEqual)
}

function useTopIds(): readonly number[] {
  return useSelector(useHandles().derived.topIds)
}

function useLeaderboardRow(id: number): Standing {
  return useSelector((state: RootState) => standingOf(state, id), shallowEqual)
}

function useSelected(): SelectedDetails | null {
  return useSelector(useHandles().derived.selectedDetails)
}

function useFeatureBucket(featureId: number): number {
  return useSelector((state: RootState) => featureBucketOf(state, featureId))
}

function useFeatureStatus(featureId: number): FeatureStatus {
  return useSelector((state: RootState) => featureStatusOf(state, featureId))
}

function useFeatureData(featureId: number): number {
  return useSelector((state: RootState) => featureDataOf(state, featureId))
}

const reduxBindings = defineBindings({
  createStore: createReduxStore,
  Provider: StoreProvider,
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

export default reduxBindings
