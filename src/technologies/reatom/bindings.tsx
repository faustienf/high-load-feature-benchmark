import { useAtom } from '@reatom/react'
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
import { cellAt } from './cells.ts'
import type { FeatureCell, Standing, UserCell } from './cells.ts'
import { FrameProvider } from './FrameProvider.tsx'
import { useHandles } from './handles.ts'
import { createBoardStore } from './store.ts'

function useDerived<Name extends DerivedName>(name: Name) {
  const { derived } = useHandles()
  const [value] = useAtom(derived[name])
  return value
}

function useUserCell(id: number): UserCell {
  return cellAt(useHandles().board.users, id)
}

function useFeatureCell(featureId: number): FeatureCell {
  return cellAt(useHandles().features, featureId)
}

function usePresenceCounts(): PresenceCounts {
  return useDerived('presenceCounts')
}

function useTotalScore(): number {
  return useDerived('totalScore')
}

function useFollowedOnline(): number {
  return useDerived('followedOnline')
}

function useVisibleStats(): VisibleStats {
  return useDerived('visibleStats')
}

function useVisibleIds(): readonly number[] {
  return useDerived('visibleIds')
}

function useTopIds(): readonly number[] {
  return useDerived('topIds')
}

function useSelected(): SelectedDetails | null {
  return useDerived('selectedDetails')
}

function useUnread(): number {
  const [unread] = useAtom(useHandles().board.unread)
  return unread
}

function useClock(): number {
  const [seconds] = useAtom(useHandles().board.clockSeconds)
  return seconds
}

function useFilterBar(): { filter: Filter; sort: SortKey } {
  const { board } = useHandles()
  const [filter] = useAtom(board.filter)
  const [sort] = useAtom(board.sort)
  return { filter, sort }
}

function useCard(id: number): CardData {
  const [card] = useAtom(useUserCell(id).card)
  return card
}

function useLeaderboardRow(id: number): Standing {
  const [standing] = useAtom(useUserCell(id).standing)
  return standing
}

function useFeatureBucket(featureId: number): number {
  const [bucket] = useAtom(useFeatureCell(featureId).bucket)
  return bucket
}

function useFeatureStatus(featureId: number): FeatureStatus {
  const [status] = useAtom(useFeatureCell(featureId).status)
  return status
}

function useFeatureData(featureId: number): number {
  const [data] = useAtom(useFeatureCell(featureId).data)
  return data
}

const reatomBoardBindings = defineBindings({
  createStore: createBoardStore,
  Provider: FrameProvider,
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

export default reatomBoardBindings
