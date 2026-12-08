import type { ComponentKind, DerivedName } from '../../../core/types.ts'

export const derivedLabels: Readonly<Record<DerivedName, string>> = {
  visibleIds: 'Visible users',
  visibleStats: 'Visible stats',
  presenceCounts: 'Presence counts',
  totalScore: 'Total score',
  topIds: 'Top users',
  followedOnline: 'Followed online',
  selectedDetails: 'Selected user',
}

export const componentLabels: Readonly<Record<ComponentKind, string>> = {
  board: 'Board',
  presenceCounts: 'Presence counts',
  totalScore: 'Total score',
  followedOnline: 'Followed online',
  visibleStats: 'Visible stats',
  filterBar: 'Filter bar',
  grid: 'Grid',
  card: 'User card',
  leaderboard: 'Leaderboard',
  leaderboardRow: 'Leaderboard row',
  selected: 'Selected user',
  badge: 'Unread badge',
  clock: 'Clock',
  appComponent: 'App component',
}
