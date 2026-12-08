import { useStore } from '@nanostores/react'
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
import { createNanostoresStore } from './store.ts'
import type { NanostoresHandles } from './store.ts'
import { storesAt } from './stores.ts'
import type { FeatureStores, UserStores } from './stores.ts'

const { Provider, useHandles } = createHandlesContext<NanostoresHandles>('NanostoresHandles')

type StandingKey = 'name' | 'score'

const standingKeys = Object.freeze<StandingKey[]>(['name', 'score']) as StandingKey[]

function useUserStores(id: number): UserStores {
  return storesAt(useHandles().board.users, id)
}

function useFeatureStores(featureId: number): FeatureStores {
  return storesAt(useHandles().features, featureId)
}

function usePresenceCounts(): PresenceCounts {
  return useStore(useHandles().derived.presenceCounts)
}

function useTotalScore(): number {
  return useStore(useHandles().derived.totalScore)
}

function useFollowedOnline(): number {
  return useStore(useHandles().derived.followedOnline)
}

function useVisibleStats(): VisibleStats {
  return useStore(useHandles().derived.visibleStats)
}

function useUnread(): number {
  return useStore(useHandles().board.unread)
}

function useClock(): number {
  return useStore(useHandles().board.clockSeconds)
}

function useFilterBar(): { filter: Filter; sort: SortKey } {
  const { board } = useHandles()
  const filter = useStore(board.filter)
  const sort = useStore(board.sort)
  return { filter, sort }
}

function useVisibleIds(): readonly number[] {
  return useStore(useHandles().derived.visibleIds)
}

function useCard(id: number): CardData {
  const user = useUserStores(id)
  const { name, score, presence } = useStore(user.record)
  const isFollowed = useStore(user.isFollowed)
  const isSelected = useStore(user.isSelected)
  return { name, score, presence, isFollowed, isSelected }
}

function useTopIds(): readonly number[] {
  return useStore(useHandles().derived.topIds)
}

function useLeaderboardRow(id: number): { name: string; score: number } {
  const { name, score } = useStore(useUserStores(id).record, { keys: standingKeys })
  return { name, score }
}

function useSelected(): SelectedDetails | null {
  const { board, derived } = useHandles()
  const selectedId = useStore(board.selectedId)
  return useStore(storesAt(derived.selectedDetailsOf, selectedId))
}

function useFeatureBucket(featureId: number): number {
  return useStore(useFeatureStores(featureId).bucket)
}

function useFeatureStatus(featureId: number): FeatureStatus {
  return useStore(useFeatureStores(featureId).status)
}

function useFeatureData(featureId: number): number {
  return useStore(useFeatureStores(featureId).data)
}

const nanostoresBindings = defineBindings({
  createStore: createNanostoresStore,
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

export default nanostoresBindings
