export { heapTolerance } from '../../../analysis/cellStats.ts'
export { endLoadWindowSeconds } from '../../../analysis/runRecord.ts'
export { minTechnologiesForRatio as ratioNeedsLibraries } from '../../../analysis/scoreboard.ts'
import { blockScheduleOf } from '../../../analysis/scoreboard.ts'
import { defaultScenario } from '../../../core/scenario.ts'

export const eventTimeWindowMs = 5000

export const deadlineAfterScheduleMs = 5000

export const checkpointPauseMs = 300

export const uiLatencyPercentile = 95

export const emulatedCpuSlowdown = 4

export const countGateScale = 1

export const defaultBlocks = blockScheduleOf(defaultScenario.durationMs)
