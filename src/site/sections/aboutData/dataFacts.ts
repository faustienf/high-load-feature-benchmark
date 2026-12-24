import { pickDetailsRun } from '../../../analysis/detailsRun.ts'
import type { PassScenario, ResultsByScale, RunSummary } from '../../../results/passTypes.ts'
import { labHarness, legacyHarness } from '../../../results/versions.ts'
import type { PassDownload, ScenarioEntry } from '../../data/publishedData.ts'
import { savedDateText } from '../../format/dateText.ts'
import { scaleRangeText } from '../blocks/blockText.ts'

export type EnvironmentTally = {
  runs: number
  gcExposed: number
  preciseMemory: number
  highlighting: number
  hidden: number
  buildModes: string[]
}

function detailsSummaries(results: ResultsByScale, technologies: readonly string[]): RunSummary[] {
  return Object.values(results).flatMap((cells) =>
    Object.entries(cells).flatMap(([technology, cell]) => {
      if (!technologies.includes(technology)) return []
      const summary = pickDetailsRun(cell)?.details?.summary
      return summary === undefined ? [] : [summary]
    }),
  )
}

export function environmentTally(
  results: ResultsByScale,
  technologies: readonly string[],
): EnvironmentTally {
  const summaries = detailsSummaries(results, technologies)
  const countOf = (isTrue: (summary: RunSummary) => boolean) => summaries.filter(isTrue).length
  return {
    runs: summaries.length,
    gcExposed: countOf(({ environment }) => environment.isGcExposed),
    preciseMemory: countOf(({ environment }) => environment.isPreciseMemoryInfo),
    highlighting: countOf(({ environment }) => environment.isHighlighting),
    hidden: countOf(({ environment }) => environment.wasHidden),
    buildModes: [...new Set(summaries.map(({ environment }) => environment.buildMode))],
  }
}

function shareText(count: number, runs: number) {
  if (count === runs) return runs === 1 ? 'the run' : `all ${runs} runs`
  return `${count} of ${runs} runs`
}

export function heapReadingsText({ runs, gcExposed, preciseMemory }: EnvironmentTally) {
  if (gcExposed === preciseMemory) {
    return gcExposed === 0
      ? 'no window.gc and no precise memory info, so no heap readings'
      : `window.gc and precise memory info in ${shareText(gcExposed, runs)}`
  }
  return `window.gc in ${shareText(gcExposed, runs)}, precise memory info in ${shareText(preciseMemory, runs)}`
}

export function highlightingText({ runs, highlighting }: EnvironmentTally) {
  return highlighting === 0 ? 'off' : `on in ${shareText(highlighting, runs)}, which adds work`
}

export function hiddenTabText({ runs, hidden }: EnvironmentTally) {
  return hidden === 0 ? 'never' : `in ${shareText(hidden, runs)}, which do not count`
}

const kilobytes = new Intl.NumberFormat('en-US', {
  style: 'unit',
  unit: 'kilobyte',
  maximumFractionDigits: 0,
})

const megabytes = new Intl.NumberFormat('en-US', {
  style: 'unit',
  unit: 'megabyte',
  maximumFractionDigits: 1,
})

const bytesPerKilobyte = 1000

export function harnessText(harness: string) {
  if (harness === labHarness) return 'Run page'
  return harness === legacyHarness ? 'original proof of concept' : harness
}

export function fileSizeText(bytes: number) {
  const inKilobytes = bytes / bytesPerKilobyte
  if (inKilobytes < bytesPerKilobyte) return kilobytes.format(Math.max(1, inKilobytes))
  return megabytes.format(inKilobytes / bytesPerKilobyte)
}

const wholeNumber = new Intl.NumberFormat('en-US')

type ScenarioName = Pick<PassScenario, 'userCount' | 'cpuSlowdown'>

function scenarioNameParts({ userCount, cpuSlowdown }: ScenarioName) {
  return [`${wholeNumber.format(userCount)} users`, `CPU ×${cpuSlowdown}`]
}

export function scenarioTitle({ scenario }: ScenarioEntry) {
  return scenarioNameParts(scenario).join(' · ')
}

export function detailsRunsText({ runs }: EnvironmentTally, scenario: ScenarioName) {
  return `${scenarioNameParts(scenario).join(', ')}: ${runs === 1 ? 'one run' : `${runs} runs`}`
}

export function scenarioDetails(entry: ScenarioEntry) {
  return [
    scaleRangeText(entry.scales),
    `${entry.runsPerCell} runs per cell`,
    `saved ${savedDateText(entry.savedAt)}`,
  ]
}

export function fileNameOf(file: string) {
  return file.split('/').at(-1) ?? file
}

export type ScenarioDownload = {
  download: PassDownload
  entry: ScenarioEntry | null
}

function byCpuThenUsers(left: ScenarioDownload, right: ScenarioDownload) {
  if (left.entry === null || right.entry === null) return 0
  const { scenario: first } = left.entry
  const { scenario: second } = right.entry
  return first.cpuSlowdown - second.cpuSlowdown || first.userCount - second.userCount
}

export function scenarioDownloads(
  downloads: readonly PassDownload[],
  entries: readonly ScenarioEntry[],
): ScenarioDownload[] {
  return downloads
    .filter((download) => download.kind === 'scenario')
    .map((download) => ({
      download,
      entry: entries.find((entry) => entry.key === download.key) ?? null,
    }))
    .toSorted(byCpuThenUsers)
}
