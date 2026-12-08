import { useAtomValue } from 'jotai'
import { defineBindings } from '../../kit/tech.ts'
import type {
  CardData,
  DerivedName,
  FeatureStatus,
  Filter,
  PresenceCounts,
  SelectedDetails,
  SortKey,
  VisibleStats,
} from '../../kit/tech.ts'
import { atomsAt } from './atoms.ts'
import type { FeatureAtoms, UserAtoms } from './atoms.ts'
import { useHandles } from './handles.ts'
import { createJotaiStore } from './store.ts'
import { StoreProvider } from './StoreProvider.tsx'

function useDerived<Name extends DerivedName>(name: Name) {
  return useAtomValue(useHandles().derived[name])
}

function useUserAtoms(id: number): UserAtoms {
  return atomsAt(useHandles().board.users, id)
}

function useFeatureAtoms(featureId: number): FeatureAtoms {
  return atomsAt(useHandles().features, featureId)
}

function usePresenceCounts(): PresenceCounts {
  const { presenceCounts } = useHandles().metricFields
  const available = useAtomValue(presenceCounts.available)
  const away = useAtomValue(presenceCounts.away)
  const offline = useAtomValue(presenceCounts.offline)
  return { available, away, offline }
}

function useTotalScore(): number {
  return useDerived('totalScore')
}

function useFollowedOnline(): number {
  return useDerived('followedOnline')
}

function useVisibleStats(): VisibleStats {
  const { visibleCount, visibleAverageScore } = useHandles().metricFields
  const count = useAtomValue(visibleCount)
  const averageScore = useAtomValue(visibleAverageScore)
  return { count, averageScore }
}

function useUnread(): number {
  return useAtomValue(useHandles().board.unread)
}

function useClock(): number {
  return useAtomValue(useHandles().board.clockSeconds)
}

function useFilterBar(): { filter: Filter; sort: SortKey } {
  const { board } = useHandles()
  const filter = useAtomValue(board.filter)
  const sort = useAtomValue(board.sort)
  return { filter, sort }
}

function useVisibleIds(): readonly number[] {
  return useDerived('visibleIds')
}

function useCard(id: number): CardData {
  const user = useUserAtoms(id)
  const name = useAtomValue(user.name)
  const score = useAtomValue(user.score)
  const presence = useAtomValue(user.presence)
  const isFollowed = useAtomValue(user.isFollowed)
  const isSelected = useAtomValue(user.isSelected)
  return { name, score, presence, isFollowed, isSelected }
}

function useTopIds(): readonly number[] {
  return useDerived('topIds')
}

function useLeaderboardRow(id: number): { name: string; score: number } {
  const user = useUserAtoms(id)
  const name = useAtomValue(user.name)
  const score = useAtomValue(user.score)
  return { name, score }
}

function useSelected(): SelectedDetails | null {
  return useDerived('selectedDetails')
}

function useFeatureBucket(featureId: number): number {
  return useAtomValue(useFeatureAtoms(featureId).bucket)
}

function useFeatureStatus(featureId: number): FeatureStatus {
  return useAtomValue(useFeatureAtoms(featureId).status)
}

function useFeatureData(featureId: number): number {
  return useAtomValue(useFeatureAtoms(featureId).data)
}

const jotaiBindings = defineBindings({
  createStore: createJotaiStore,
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

export default jotaiBindings
