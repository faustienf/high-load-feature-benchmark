import { shallowEqual, useSelector } from '@xstate/react'
import { createHandlesContext, defineBindings } from '../../kit/tech.ts'
import type {
  CardData,
  FeatureStatus,
  Filter,
  PresenceCounts,
  SelectedDetails,
  SortKey,
  VisibleStats,
} from '../../kit/tech.ts'
import {
  selectCard,
  selectClockSeconds,
  selectFeatureBucket,
  selectFeatureData,
  selectFeatureStatus,
  selectFilterBar,
  selectLeaderboardRow,
  selectUnread,
} from './selectors.ts'
import { createXstateStore, featureActorOf } from './store.ts'
import type { XstateHandles } from './store.ts'

const { Provider, useHandles } = createHandlesContext<XstateHandles>('XstateActors')

function usePresenceCounts(): PresenceCounts {
  const { board, derived } = useHandles()
  return useSelector(board, derived.presenceCounts, shallowEqual)
}

function useTotalScore(): number {
  const { board, derived } = useHandles()
  return useSelector(board, derived.totalScore)
}

function useFollowedOnline(): number {
  const { board, derived } = useHandles()
  return useSelector(board, derived.followedOnline)
}

function useVisibleStats(): VisibleStats {
  const { board, derived } = useHandles()
  return useSelector(board, derived.visibleStats, shallowEqual)
}

function useUnread(): number {
  const { board } = useHandles()
  return useSelector(board, selectUnread)
}

function useClock(): number {
  const { board } = useHandles()
  return useSelector(board, selectClockSeconds)
}

function useFilterBar(): { filter: Filter; sort: SortKey } {
  const { board } = useHandles()
  return useSelector(board, selectFilterBar, shallowEqual)
}

function useVisibleIds(): readonly number[] {
  const { board, derived } = useHandles()
  return useSelector(board, derived.visibleIds, shallowEqual)
}

function useCard(id: number): CardData {
  const { board } = useHandles()
  return useSelector(board, (snapshot) => selectCard(snapshot, id), shallowEqual)
}

function useTopIds(): readonly number[] {
  const { board, derived } = useHandles()
  return useSelector(board, derived.topIds, shallowEqual)
}

function useLeaderboardRow(id: number): { name: string; score: number } {
  const { board } = useHandles()
  return useSelector(board, (snapshot) => selectLeaderboardRow(snapshot, id), shallowEqual)
}

function useSelected(): SelectedDetails | null {
  const { board, derived } = useHandles()
  return useSelector(board, derived.selectedDetails, shallowEqual)
}

function useFeatureBucket(featureId: number): number {
  const { features } = useHandles()
  return useSelector(featureActorOf(features, featureId), selectFeatureBucket)
}

function useFeatureStatus(featureId: number): FeatureStatus {
  const { features } = useHandles()
  return useSelector(featureActorOf(features, featureId), selectFeatureStatus)
}

function useFeatureData(featureId: number): number {
  const { features } = useHandles()
  return useSelector(featureActorOf(features, featureId), selectFeatureData)
}

const xstateBindings = defineBindings({
  createStore: createXstateStore,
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

export default xstateBindings
