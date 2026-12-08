import { useQueries, useQuery } from '@tanstack/react-query'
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
import { ClientProvider } from './ClientProvider.tsx'
import { useHandles } from './handles.ts'
import {
  boardSliceQuery,
  bucketOf,
  cardOf,
  clockQuery,
  dataFieldOf,
  dataOf,
  featureSliceQuery,
  standingOf,
  statusOf,
  unreadQuery,
} from './queries.ts'
import type { BoardData, Standing } from './queries.ts'
import { createTanstackQueryStore } from './store.ts'

function filterBarOf({ filter, sort }: BoardData): { filter: Filter; sort: SortKey } {
  return { filter, sort }
}

function usePresenceCounts(): PresenceCounts {
  return useQueries(useHandles().derived.presenceCounts)
}

function useTotalScore(): number {
  return useQueries(useHandles().derived.totalScore)
}

function useFollowedOnline(): number {
  return useQueries(useHandles().derived.followedOnline)
}

function useVisibleStats(): VisibleStats {
  return useQueries(useHandles().derived.visibleStats)
}

function useVisibleIds(): readonly number[] {
  return useQueries(useHandles().derived.visibleIds)
}

function useTopIds(): readonly number[] {
  return useQueries(useHandles().derived.topIds)
}

function useSelected(): SelectedDetails | null {
  return useQueries(useHandles().derived.selectedDetails)
}

function useUnread(): number {
  return dataOf(useQuery(unreadQuery()))
}

function useClock(): number {
  return dataOf(useQuery(clockQuery()))
}

function useFilterBar(): { filter: Filter; sort: SortKey } {
  return dataOf(useQuery(boardSliceQuery(filterBarOf)))
}

function useCard(id: number): CardData {
  return dataOf(useQuery(boardSliceQuery((board) => cardOf(board, id))))
}

function useLeaderboardRow(id: number): Standing {
  return dataOf(useQuery(boardSliceQuery((board) => standingOf(board, id))))
}

function useFeatureBucket(featureId: number): number {
  return dataOf(useQuery(featureSliceQuery(featureId, bucketOf)))
}

function useFeatureStatus(featureId: number): FeatureStatus {
  return dataOf(useQuery(featureSliceQuery(featureId, statusOf)))
}

function useFeatureData(featureId: number): number {
  return dataOf(useQuery(featureSliceQuery(featureId, dataFieldOf)))
}

const tanstackQueryBindings = defineBindings({
  createStore: createTanstackQueryStore,
  Provider: ClientProvider,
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

export default tanstackQueryBindings
