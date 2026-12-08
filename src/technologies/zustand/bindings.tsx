import { useStore } from 'zustand'
import { useShallow } from 'zustand/shallow'
import { createHandlesContext, defineBindings, featureBucket } from '../../kit/tech.ts'
import type {
  CardData,
  Derive,
  FeatureStatus,
  Filter,
  PresenceCounts,
  SelectedDetails,
  SortKey,
  User,
  VisibleStats,
} from '../../kit/tech.ts'
import { createZustandStore, featureStoreOf, userWithId } from './store.ts'
import type { BoardData, FeatureState, ZustandHandles } from './store.ts'

const { Provider, useHandles } = createHandlesContext<ZustandHandles>('ZustandStores')

function pickUsers(users: readonly User[], ids: readonly number[]) {
  return ids.map((id) => userWithId(users, id))
}

function visibleIdsIn(board: BoardData, derive: Derive) {
  return derive.visibleIds(board.users, () => board.followedIds, board)
}

function usePresenceCounts(): PresenceCounts {
  const { board, derive } = useHandles()
  return useStore(
    board,
    useShallow(({ users }) => derive.presenceCounts(users)),
  )
}

function useTotalScore(): number {
  const { board, derive } = useHandles()
  return useStore(board, ({ users }) => derive.totalScore(users))
}

function useFollowedOnline(): number {
  const { board, derive } = useHandles()
  return useStore(board, ({ users, followedIds }) =>
    derive.followedOnline(pickUsers(users, followedIds)),
  )
}

function useVisibleStats(): VisibleStats {
  const { board, derive } = useHandles()
  return useStore(
    board,
    useShallow((state) => derive.visibleStats(pickUsers(state.users, visibleIdsIn(state, derive)))),
  )
}

function useUnread(): number {
  const { board } = useHandles()
  return useStore(board, ({ unread }) => unread)
}

function useClock(): number {
  const { board } = useHandles()
  return useStore(board, ({ clockSeconds }) => clockSeconds)
}

function useFilterBar(): { filter: Filter; sort: SortKey } {
  const { board } = useHandles()
  const filter = useStore(board, (state) => state.filter)
  const sort = useStore(board, (state) => state.sort)
  return { filter, sort }
}

function useVisibleIds(): readonly number[] {
  const { board, derive } = useHandles()
  return useStore(
    board,
    useShallow((state) => visibleIdsIn(state, derive)),
  )
}

function useCard(id: number): CardData {
  const { board } = useHandles()
  return useStore(
    board,
    useShallow(({ users, followedIds, selectedId }) => {
      const { name, score, presence } = userWithId(users, id)
      return {
        name,
        score,
        presence,
        isFollowed: followedIds.includes(id),
        isSelected: selectedId === id,
      }
    }),
  )
}

function useTopIds(): readonly number[] {
  const { board, derive } = useHandles()
  return useStore(
    board,
    useShallow(({ users, isLeaderboardOpen }) => derive.topIds(isLeaderboardOpen, () => users)),
  )
}

function useLeaderboardRow(id: number): { name: string; score: number } {
  const { board } = useHandles()
  return useStore(
    board,
    useShallow(({ users }) => {
      const { name, score } = userWithId(users, id)
      return { name, score }
    }),
  )
}

function useSelected(): SelectedDetails | null {
  const { board, derive } = useHandles()
  return useStore(
    board,
    useShallow(({ users, followedIds, selectedId }) =>
      derive.selectedDetails(users[selectedId], followedIds.includes(selectedId)),
    ),
  )
}

function counterBucketOf({ counter }: FeatureState) {
  return featureBucket(counter)
}

function statusOf({ status }: FeatureState) {
  return status
}

function dataOf({ data }: FeatureState) {
  return data
}

function useFeatureBucket(featureId: number): number {
  const { features } = useHandles()
  return useStore(featureStoreOf(features, featureId), counterBucketOf)
}

function useFeatureStatus(featureId: number): FeatureStatus {
  const { features } = useHandles()
  return useStore(featureStoreOf(features, featureId), statusOf)
}

function useFeatureData(featureId: number): number {
  const { features } = useHandles()
  return useStore(featureStoreOf(features, featureId), dataOf)
}

const zustandBindings = defineBindings({
  createStore: createZustandStore,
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

export default zustandBindings
