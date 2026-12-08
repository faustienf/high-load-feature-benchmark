import type { CurrentFactor } from '../scoringRules.ts'

export const fourFactorPreview: readonly CurrentFactor[] = [
  'eventTime',
  'load',
  'uiLatency',
  'lostEvents',
]
