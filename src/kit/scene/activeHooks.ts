import type { TechnologyHooks } from '../tech.ts'

function failNoTechnology(): never {
  throw new Error('a tracked component rendered before a technology was installed')
}

const noTechnology: TechnologyHooks = {
  usePresenceCounts: failNoTechnology,
  useTotalScore: failNoTechnology,
  useFollowedOnline: failNoTechnology,
  useVisibleStats: failNoTechnology,
  useUnread: failNoTechnology,
  useClock: failNoTechnology,
  useFilterBar: failNoTechnology,
  useVisibleIds: failNoTechnology,
  useCard: failNoTechnology,
  useTopIds: failNoTechnology,
  useLeaderboardRow: failNoTechnology,
  useSelected: failNoTechnology,
  useFeatureBucket: failNoTechnology,
  useFeatureStatus: failNoTechnology,
  useFeatureData: failNoTechnology,
}

export let activeHooks: TechnologyHooks = noTechnology

export function installHooks(hooks: TechnologyHooks) {
  activeHooks = hooks
}
