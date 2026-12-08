import { BoardFrame } from '../views/BoardFrame.tsx'
import { AppArea } from './AppArea.tsx'
import { useScene } from './SceneContext.ts'
import { useBenchRender } from './useBenchRender.ts'

export function Board() {
  const { components } = useScene()
  const rootRef = useBenchRender('board', null)
  const {
    presenceCounts: PresenceCounts,
    totalScore: TotalScore,
    followedOnline: FollowedOnline,
    visibleStats: VisibleStats,
    badge: Badge,
    clock: Clock,
    filterBar: FilterBar,
    grid: Grid,
    leaderboard: Leaderboard,
    selected: Selected,
  } = components
  return (
    <BoardFrame
      rootRef={rootRef}
      metrics={
        <>
          <PresenceCounts />
          <TotalScore />
          <FollowedOnline />
          <VisibleStats />
        </>
      }
      tickers={
        <>
          <Badge />
          <Clock />
        </>
      }
      filters={<FilterBar />}
      grid={<Grid />}
      aside={
        <>
          <Leaderboard />
          <Selected />
        </>
      }
      app={<AppArea />}
    />
  )
}
