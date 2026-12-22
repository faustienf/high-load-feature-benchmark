import { inLibraryOrder } from '../data/libraryOrder.ts'
import { scalesOf } from '../../analysis/scales.ts'
import { wholeSecondsOf } from '../../core/scenario.ts'
import type { Pass, ScenarioResults } from '../../results/passTypes.ts'
import { savedRangeText } from '../format/dateText.ts'
import { countText } from '../format/numberText.ts'

export type DatasetFacts = {
  runs: number
  failedRuns: number
  technologies: readonly string[]
  scenarios: readonly string[]
  saved: string | null
  build: string
}

const shortCommitLength = 7

function scaleText(scales: readonly number[]) {
  const first = scales[0]
  const last = scales.at(-1)
  if (first === undefined || last === undefined) return 'no scales'
  return first === last ? `scale ${first}` : `scales ${first}–${last}`
}

function scenarioText({ scenario, resultsByScale }: ScenarioResults) {
  return [
    `${countText(scenario.userCount)} users`,
    `CPU ×${scenario.cpuSlowdown}`,
    scaleText(scalesOf(resultsByScale)),
    `${wholeSecondsOf(scenario.durationMs)} s per run`,
  ].join(' · ')
}

function buildText(pass: Pass) {
  const react = `React ${pass.build.react}, ${pass.build.mode}`
  if (pass.schemaVersion === 1) return react
  const { commit, isDraft } = pass.source
  if (isDraft) return `${react}, built from a dirty or commit-less tree`
  return commit === null ? react : `${react}, commit ${commit.slice(0, shortCommitLength)}`
}

export function datasetFactsOf(pass: Pass): DatasetFacts {
  let runs = 0
  let failedRuns = 0
  const technologies = new Set<string>()
  for (const { resultsByScale } of pass.scenarios) {
    for (const cells of Object.values(resultsByScale)) {
      for (const [technology, cell] of Object.entries(cells)) {
        runs += cell.runs.length
        failedRuns += cell.failedRuns
        technologies.add(technology)
      }
    }
  }
  return {
    runs,
    failedRuns,
    technologies: inLibraryOrder(Object.keys(pass.libraries)).filter((technology) =>
      technologies.has(technology),
    ),
    scenarios: pass.scenarios.map(scenarioText),
    saved: savedRangeText(pass.scenarios),
    build: buildText(pass),
  }
}

export function runCountText(count: number) {
  return `${countText(count)} ${count === 1 ? 'run' : 'runs'}`
}

export function runsText({ runs, failedRuns }: Pick<DatasetFacts, 'runs' | 'failedRuns'>) {
  const finished = runCountText(runs)
  return failedRuns === 0 ? finished : `${finished}, ${countText(failedRuns)} failed`
}
