export const recomputeExceptions = ['no-input-memo', 'fixed-inputs'] as const

export const libraryTimerException = 'library-timer'

export const technologyExceptions = [
  'no-memo',
  ...recomputeExceptions,
  libraryTimerException,
] as const

export type RecomputeException = (typeof recomputeExceptions)[number]

export function recomputeExceptionOf(
  exceptions: readonly string[] | undefined,
): RecomputeException | null {
  return recomputeExceptions.find((exception) => exceptions?.includes(exception) === true) ?? null
}

export function isCountedAtRealtimeOnly(exceptions: readonly string[] | undefined): boolean {
  return exceptions?.includes(libraryTimerException) === true
}

export const technologyHookNames = [
  'usePresenceCounts',
  'useTotalScore',
  'useFollowedOnline',
  'useVisibleStats',
  'useUnread',
  'useClock',
  'useFilterBar',
  'useVisibleIds',
  'useCard',
  'useTopIds',
  'useLeaderboardRow',
  'useSelected',
  'useFeatureBucket',
  'useFeatureStatus',
  'useFeatureData',
] as const

export const storePieceName = 'createStore'
