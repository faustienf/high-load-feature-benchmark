import { byAscending } from '../../core/byAscending.ts'
import { defaultScenario } from '../../core/scenario.ts'
import type { ScenarioEntry } from './publishedData.ts'
import { hasDefaultLoad } from './publishedData.ts'

function isMainCandidate({ scenario }: ScenarioEntry) {
  return hasDefaultLoad(scenario) && scenario.userCount === defaultScenario.userCount
}

function mainCandidates(entries: readonly ScenarioEntry[]) {
  const main = entries.filter(isMainCandidate)
  return main.length > 0 ? main : entries
}

export function cpuOptionsOf(entries: readonly ScenarioEntry[]) {
  const slowdowns = new Set(mainCandidates(entries).map((entry) => entry.scenario.cpuSlowdown))
  return [...slowdowns].sort(byAscending)
}

function byMostScales(left: ScenarioEntry, right: ScenarioEntry) {
  return right.scales.length - left.scales.length
}

export function mainScenarioAt(
  entries: readonly ScenarioEntry[],
  cpuSlowdown: number,
): ScenarioEntry | null {
  const atCpu = mainCandidates(entries).filter(
    (entry) => entry.scenario.cpuSlowdown === cpuSlowdown,
  )
  return atCpu.toSorted(byMostScales)[0] ?? null
}

export const userCountSweepCpu = 1

function byUserCount(left: ScenarioEntry, right: ScenarioEntry) {
  return left.scenario.userCount - right.scenario.userCount
}

export function userCountEntriesOf(
  entries: readonly ScenarioEntry[],
  cpuSlowdown = userCountSweepCpu,
): ScenarioEntry[] {
  const candidates = entries.filter(
    ({ scenario }) => hasDefaultLoad(scenario) && scenario.cpuSlowdown === cpuSlowdown,
  )
  const userCounts = new Set(candidates.map((entry) => entry.scenario.userCount))
  return [...userCounts]
    .flatMap((userCount) => {
      const atCount = candidates.filter((entry) => entry.scenario.userCount === userCount)
      const best = atCount.toSorted(byMostScales)[0]
      return best === undefined ? [] : [best]
    })
    .toSorted(byUserCount)
}
