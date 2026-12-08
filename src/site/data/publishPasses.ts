import { scalesOf } from '../../analysis/scales.ts'
import type { Pass, ScenarioResults } from '../../results/passTypes.ts'
import { scenarioKeyOf } from '../../results/scenarioList.ts'
import type {
  DataIndex,
  PassDownload,
  PassHeader,
  PublishedPass,
  ScenarioEntry,
} from './publishedData.ts'

export { scenarioKeyOf } from '../../results/scenarioList.ts'

export type PublishedFile = {
  path: string
  json: string
}

export const passFileName = 'pass.json'

const fileNamePart = /^[a-z0-9][a-z0-9.-]*$/

export function headerOf(pass: Pass): PassHeader {
  const { scenarios: _scenarios, ...header } = pass
  return header
}

function runsPerCellOf(results: ScenarioResults) {
  let most = 0
  for (const cells of Object.values(results.resultsByScale)) {
    for (const cell of Object.values(cells)) {
      most = Math.max(most, cell.runs.length + cell.failedRuns)
    }
  }
  return most
}

function requireFileNamePart(part: string, what: string) {
  if (!fileNamePart.test(part)) throw new Error(`${what} "${part}" cannot be used in a file name`)
}

export function scenarioEntryOf(pass: Pass, results: ScenarioResults): ScenarioEntry {
  const key = scenarioKeyOf(results.scenario)
  requireFileNamePart(key, 'Scenario key')
  return {
    key,
    scenario: results.scenario,
    savedAt: results.savedAt,
    scales: scalesOf(results.resultsByScale),
    runsPerCell: runsPerCellOf(results),
    file: `${pass.id}/${key}.json`,
  }
}

function latestSavedAt(published: PublishedPass) {
  return published.scenarios.reduce(
    (latest, entry) => (entry.savedAt > latest ? entry.savedAt : latest),
    '',
  )
}

function byNewestFirst(left: PublishedPass, right: PublishedPass) {
  return latestSavedAt(right).localeCompare(latestSavedAt(left))
}

function byteLengthOf(json: string) {
  return new TextEncoder().encode(json).length
}

function publishPass(pass: Pass, files: PublishedFile[]): PublishedPass {
  requireFileNamePart(pass.id, 'Pass id')
  const passFile = { path: `${pass.id}/${passFileName}`, json: JSON.stringify(pass) }
  const downloads: PassDownload[] = [
    { kind: 'pass', key: pass.id, file: passFile.path, bytes: byteLengthOf(passFile.json) },
  ]
  const scenarios = pass.scenarios.map((results) => {
    const entry = scenarioEntryOf(pass, results)
    const json = JSON.stringify(results)
    files.push({ path: entry.file, json })
    downloads.push({
      kind: 'scenario',
      key: entry.key,
      file: entry.file,
      bytes: byteLengthOf(json),
    })
    return entry
  })
  files.push(passFile)
  return { header: headerOf(pass), scenarios, downloads }
}

export function publishPasses(passes: readonly Pass[]) {
  const files: PublishedFile[] = []
  const published = passes.map((pass) => publishPass(pass, files))
  const index: DataIndex = { passes: published.toSorted(byNewestFirst) }
  return { index, files }
}
