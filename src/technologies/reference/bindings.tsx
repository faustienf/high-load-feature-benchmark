import { useSyncExternalStore } from 'react'
import { createHandlesContext, defineBindings, featureBucket } from '../../kit/tech.ts'
import type {
  CardData,
  Feature,
  FeatureStatus,
  Filter,
  PresenceCounts,
  SelectedDetails,
  SortKey,
  User,
  VisibleStats,
} from '../../kit/tech.ts'
import { createReferenceStore } from './store.ts'
import type { ReferenceSnapshot, ReferenceStore } from './store.ts'

const { Provider, useHandles } = createHandlesContext<ReferenceStore>('ReferenceStore')

function useSnapshotValue<Value>(select: (snapshot: ReferenceSnapshot) => Value): Value {
  const store = useHandles()
  return useSyncExternalStore(store.subscribe, () => select(store.read()))
}

function userOf(snapshot: ReferenceSnapshot, id: number): User {
  const user = snapshot.state.users[id]
  if (user === undefined) throw new RangeError(`there is no user ${id}`)
  return user
}

function featureOf(snapshot: ReferenceSnapshot, id: number): Feature {
  const feature = snapshot.state.features[id]
  if (feature === undefined) throw new RangeError(`there is no feature ${id}`)
  return feature
}

function usePresenceCounts(): PresenceCounts {
  return useSnapshotValue((snapshot) => snapshot.presenceCounts)
}

function useTotalScore(): number {
  return useSnapshotValue((snapshot) => snapshot.totalScore)
}

function useFollowedOnline(): number {
  return useSnapshotValue((snapshot) => snapshot.followedOnline)
}

function useVisibleStats(): VisibleStats {
  return useSnapshotValue((snapshot) => snapshot.visibleStats)
}

function useUnread(): number {
  return useSnapshotValue((snapshot) => snapshot.state.unread)
}

function useClock(): number {
  return useSnapshotValue((snapshot) => snapshot.state.clockSeconds)
}

function useFilterBar(): { filter: Filter; sort: SortKey } {
  const filter = useSnapshotValue((snapshot) => snapshot.state.filter)
  const sort = useSnapshotValue((snapshot) => snapshot.state.sort)
  return { filter, sort }
}

function useVisibleIds(): readonly number[] {
  return useSnapshotValue((snapshot) => snapshot.visibleIds)
}

function useCard(id: number): CardData {
  const user = useSnapshotValue((snapshot) => userOf(snapshot, id))
  const isFollowed = useSnapshotValue((snapshot) => snapshot.state.followedIds.includes(id))
  const isSelected = useSnapshotValue((snapshot) => snapshot.state.selectedId === id)
  return { name: user.name, score: user.score, presence: user.presence, isFollowed, isSelected }
}

function useTopIds(): readonly number[] {
  return useSnapshotValue((snapshot) => snapshot.topIds)
}

function useLeaderboardRow(id: number): { name: string; score: number } {
  const name = useSnapshotValue((snapshot) => userOf(snapshot, id).name)
  const score = useSnapshotValue((snapshot) => userOf(snapshot, id).score)
  return { name, score }
}

function useSelected(): SelectedDetails | null {
  return useSnapshotValue((snapshot) => snapshot.selectedDetails)
}

function useFeatureBucket(featureId: number): number {
  return useSnapshotValue((snapshot) => featureBucket(featureOf(snapshot, featureId).counter))
}

function useFeatureStatus(featureId: number): FeatureStatus {
  return useSnapshotValue((snapshot) => featureOf(snapshot, featureId).status)
}

function useFeatureData(featureId: number): number {
  return useSnapshotValue((snapshot) => featureOf(snapshot, featureId).data)
}

const referenceBindings = defineBindings({
  createStore: createReferenceStore,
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

export default referenceBindings
