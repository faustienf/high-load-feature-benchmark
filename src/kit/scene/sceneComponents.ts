import { memo } from 'react'
import type { ComponentType } from 'react'
import type { ComponentKind } from '../../core/types.ts'
import type { ComponentWrapper } from '../tech.ts'
import { Board } from './Board.tsx'
import {
  AppComponent,
  Badge,
  Card,
  Clock,
  FilterBar,
  FollowedOnline,
  Grid,
  Leaderboard,
  LeaderboardRow,
  PresenceCounts,
  Selected,
  TotalScore,
  VisibleStats,
} from './trackedComponents.tsx'

type KeyedProps = {
  card: { id: number }
  leaderboardRow: { id: number; rank: number }
  appComponent: { id: number }
}

export const keyedKinds = [
  'card',
  'leaderboardRow',
  'appComponent',
] as const satisfies readonly (keyof KeyedProps)[]

export type SceneComponents = {
  readonly [Kind in ComponentKind]: ComponentType<
    Kind extends keyof KeyedProps ? KeyedProps[Kind] : object
  >
}

const leaveUnwrapped: ComponentWrapper = (component) => component

function wrapAll(wrap: ComponentWrapper): SceneComponents {
  return {
    board: wrap(Board),
    presenceCounts: wrap(PresenceCounts),
    totalScore: wrap(TotalScore),
    followedOnline: wrap(FollowedOnline),
    visibleStats: wrap(VisibleStats),
    filterBar: wrap(FilterBar),
    grid: wrap(Grid),
    card: memo(wrap(Card)),
    leaderboard: wrap(Leaderboard),
    leaderboardRow: memo(wrap(LeaderboardRow)),
    selected: wrap(Selected),
    badge: wrap(Badge),
    clock: wrap(Clock),
    appComponent: memo(wrap(AppComponent)),
  }
}

const componentsByWrapper = new WeakMap<ComponentWrapper, SceneComponents>()

export function sceneComponentsFor(wrap: ComponentWrapper = leaveUnwrapped): SceneComponents {
  const known = componentsByWrapper.get(wrap)
  if (known !== undefined) return known
  const components = wrapAll(wrap)
  componentsByWrapper.set(wrap, components)
  return components
}
