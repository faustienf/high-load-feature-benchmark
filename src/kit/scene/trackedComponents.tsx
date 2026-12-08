import { getAppComponentReads } from '../../core/appLoad.ts'
import type {
  AppComponentView as AppComponentData,
  CardView as CardData,
} from '../../core/types.ts'
import { AppComponentView } from '../views/AppComponentView.tsx'
import { CardView } from '../views/CardView.tsx'
import { FilterBarView } from '../views/FilterBarView.tsx'
import { GridView } from '../views/GridView.tsx'
import { LeaderboardRowView } from '../views/LeaderboardRowView.tsx'
import { LeaderboardView } from '../views/LeaderboardView.tsx'
import {
  BadgeView,
  ClockView,
  FollowedOnlineView,
  PresenceCountsView,
  TotalScoreView,
  VisibleStatsView,
} from '../views/MetricViews.tsx'
import { SelectedView } from '../views/SelectedView.tsx'
import { activeHooks } from './activeHooks.ts'
import { useScene } from './SceneContext.ts'
import { useBenchRender } from './useBenchRender.ts'

export function PresenceCounts() {
  const counts = activeHooks.usePresenceCounts()
  const view = { available: counts.available, away: counts.away, offline: counts.offline }
  const rootRef = useBenchRender('presenceCounts', view)
  return <PresenceCountsView view={view} rootRef={rootRef} />
}

export function TotalScore() {
  const view = { value: activeHooks.useTotalScore() }
  const rootRef = useBenchRender('totalScore', view)
  return <TotalScoreView view={view} rootRef={rootRef} />
}

export function FollowedOnline() {
  const view = { value: activeHooks.useFollowedOnline() }
  const rootRef = useBenchRender('followedOnline', view)
  return <FollowedOnlineView view={view} rootRef={rootRef} />
}

export function VisibleStats() {
  const stats = activeHooks.useVisibleStats()
  const view = { count: stats.count, averageScore: stats.averageScore }
  const rootRef = useBenchRender('visibleStats', view)
  return <VisibleStatsView view={view} rootRef={rootRef} />
}

export function Badge() {
  const view = { unread: activeHooks.useUnread() }
  const rootRef = useBenchRender('badge', view)
  return <BadgeView view={view} rootRef={rootRef} />
}

export function Clock() {
  const view = { seconds: activeHooks.useClock() }
  const rootRef = useBenchRender('clock', view)
  return <ClockView view={view} rootRef={rootRef} />
}

export function FilterBar() {
  const { filter, sort } = activeHooks.useFilterBar()
  const view = {
    presence: filter.presence,
    minScore: filter.minScore,
    isFollowedOnly: filter.isFollowedOnly,
    sort,
  }
  const rootRef = useBenchRender('filterBar', view)
  return <FilterBarView view={view} rootRef={rootRef} />
}

export function Grid() {
  const visibleIds = activeHooks.useVisibleIds()
  const CardSlot = useScene().components.card
  const rootRef = useBenchRender('grid', visibleIds)
  const cards = visibleIds.map((userId) => <CardSlot key={userId} id={userId} />)
  return <GridView rootRef={rootRef}>{cards}</GridView>
}

export function Card({ id }: { id: number }) {
  const data = activeHooks.useCard(id)
  const view: CardData = {
    id,
    name: data.name,
    score: data.score,
    presence: data.presence,
    isFollowed: data.isFollowed,
    isSelected: data.isSelected,
  }
  const rootRef = useBenchRender('card', view, String(id))
  return <CardView view={view} rootRef={rootRef} />
}

export function Leaderboard() {
  const topIds = activeHooks.useTopIds()
  const RowSlot = useScene().components.leaderboardRow
  const rootRef = useBenchRender('leaderboard', topIds)
  const rows = topIds.map((userId, position) => (
    <RowSlot key={userId} id={userId} rank={position + 1} />
  ))
  return (
    <LeaderboardView rootRef={rootRef} isEmpty={rows.length === 0}>
      {rows}
    </LeaderboardView>
  )
}

export function LeaderboardRow({ id, rank }: { id: number; rank: number }) {
  const row = activeHooks.useLeaderboardRow(id)
  const view = { id, rank, name: row.name, score: row.score }
  const rootRef = useBenchRender('leaderboardRow', view, String(id))
  return <LeaderboardRowView view={view} rootRef={rootRef} />
}

export function Selected() {
  const details = activeHooks.useSelected()
  const view =
    details === null
      ? null
      : {
          id: details.id,
          name: details.name,
          score: details.score,
          presence: details.presence,
          isFollowed: details.isFollowed,
        }
  const rootRef = useBenchRender('selected', view)
  return <SelectedView view={view} rootRef={rootRef} />
}

export function AppComponent({ id }: { id: number }) {
  const { app } = useScene()
  const reads = getAppComponentReads(id, app.features)
  const bucketA = activeHooks.useFeatureBucket(reads.bucketA)
  const statusB = activeHooks.useFeatureStatus(reads.statusB)
  const dataC = activeHooks.useFeatureData(reads.dataC)
  const bucketD = activeHooks.useFeatureBucket(reads.bucketD)
  const statusE = activeHooks.useFeatureStatus(reads.statusE)
  const view: AppComponentData = { id, bucketA, statusB, dataC, bucketD, statusE }
  const rootRef = useBenchRender('appComponent', view, String(id))
  return <AppComponentView view={view} rootRef={rootRef} />
}
