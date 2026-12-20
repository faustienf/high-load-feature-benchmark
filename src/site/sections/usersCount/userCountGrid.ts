import type { UserCountRow, UserCountSweep } from '../../../analysis/userCountSweep.ts'
import { buildUserCountSweep } from '../../../analysis/userCountSweep.ts'
import type { ScenarioData } from '../../data/scenarioData.ts'
import type { NameOf } from '../blocks/blockText.ts'
import { atUserCountsText, namedUserCountsText } from './userCountText.ts'

export function userCountSweepOf(
  scenarios: readonly ScenarioData[],
  technologies: readonly string[],
): UserCountSweep {
  return buildUserCountSweep(
    scenarios.map((scenario) => ({
      userCount: scenario.scenario.userCount,
      results: scenario.results,
    })),
    technologies,
  )
}

export function hasCellAt(row: UserCountRow, index: number) {
  return (
    (row.byUserCount[index] ?? null) !== null || (row.headroomByUserCount[index] ?? null) !== null
  )
}

export function hasAnyCell(row: UserCountRow) {
  return row.byUserCount.some((_, index) => hasCellAt(row, index))
}

export function hasAnyStats(row: UserCountRow) {
  return row.byUserCount.some((stats) => stats !== null)
}

export function shownRowsOf(sweep: UserCountSweep, visibleTechnologies: readonly string[]) {
  return sweep.rows.filter((row) => visibleTechnologies.includes(row.technology) && hasAnyCell(row))
}

export function noRunsNotes(
  sweep: UserCountSweep,
  visibleTechnologies: readonly string[],
  nameOf: NameOf,
): string[] {
  return sweep.rows
    .filter(({ technology }) => visibleTechnologies.includes(technology))
    .flatMap((row) => {
      const missing = sweep.userCounts.filter((_, index) => !hasCellAt(row, index))
      if (missing.length === 0) return []
      const name = nameOf(row.technology)
      if (missing.length === sweep.userCounts.length) {
        return [`${name} has no runs at these user counts.`]
      }
      return [`${name} has no runs at ${namedUserCountsText(missing, sweep.userCounts)}.`]
    })
}

export function noFinishedRunNotes(
  sweep: UserCountSweep,
  visibleTechnologies: readonly string[],
  nameOf: NameOf,
): string[] {
  return sweep.rows
    .filter((row) => visibleTechnologies.includes(row.technology))
    .filter((row) => hasAnyCell(row) && !hasAnyStats(row))
    .map((row) => {
      const timedOut = sweep.userCounts.filter(
        (_, index) => row.headroomByUserCount[index]?.isTimedOut === true,
      )
      return `${nameOf(row.technology)} timed out ${atUserCountsText(timedOut, sweep.userCounts)}: no event time.`
    })
}
