import type { Pass, PassScenario, ScenarioResults } from '../../results/passTypes.ts'

export { hasDefaultLoad } from '../../results/scenarioList.ts'

export const dataDirectory = 'data'
export const indexFile = 'index.json'

export type PassHeader = Pass extends infer Each
  ? Each extends Pass
    ? Omit<Each, 'scenarios'>
    : never
  : never

export type ScenarioEntry = {
  key: string
  scenario: PassScenario
  savedAt: string
  scales: number[]
  runsPerCell: number
  file: string
  results?: ScenarioResults
}

export type DownloadKind = 'pass' | 'scenario'

export type PassDownload = {
  kind: DownloadKind
  key: string
  file: string
  bytes: number
}

export type PublishedPass = {
  header: PassHeader
  scenarios: ScenarioEntry[]
  downloads: PassDownload[]
}

export type DataIndex = {
  passes: PublishedPass[]
}

export class PublishedDataError extends Error {
  override name = 'PublishedDataError'

  constructor(path: string, expected: string) {
    super(`${path}: expected ${expected}`)
  }
}

type JsonRecord = Readonly<Record<string, unknown>>

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function recordAt(value: unknown, path: string): JsonRecord {
  if (!isRecord(value)) throw new PublishedDataError(path, 'an object')
  return value
}

function listAt(value: unknown, path: string): readonly unknown[] {
  if (!Array.isArray(value)) throw new PublishedDataError(path, 'a list')
  return value
}

function requireText(value: unknown, path: string) {
  if (typeof value !== 'string') throw new PublishedDataError(path, 'text')
}

function requireNumber(value: unknown, path: string) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new PublishedDataError(path, 'a number')
  }
}

function requireScenario(value: unknown, path: string) {
  const scenario = recordAt(value, path)
  for (const field of [
    'durationMs',
    'startScoreRate',
    'endScoreRate',
    'userCount',
    'cpuSlowdown',
  ]) {
    requireNumber(scenario[field], `${path}.${field}`)
  }
}

function requireHeader(value: unknown, path: string) {
  const header = recordAt(value, path)
  for (const field of ['id', 'label', 'harness', 'note']) {
    requireText(header[field], `${path}.${field}`)
  }
  recordAt(header.build, `${path}.build`)
  recordAt(header.environment, `${path}.environment`)
  recordAt(header.libraries, `${path}.libraries`)
}

function requireEntry(value: unknown, path: string) {
  const entry = recordAt(value, path)
  requireText(entry.key, `${path}.key`)
  requireText(entry.file, `${path}.file`)
  requireText(entry.savedAt, `${path}.savedAt`)
  requireNumber(entry.runsPerCell, `${path}.runsPerCell`)
  requireScenario(entry.scenario, `${path}.scenario`)
  listAt(entry.scales, `${path}.scales`).forEach((scale, index) =>
    requireNumber(scale, `${path}.scales[${index}]`),
  )
}

const downloadKinds: ReadonlySet<unknown> = new Set<DownloadKind>(['pass', 'scenario'])

function requireDownload(value: unknown, path: string) {
  const download = recordAt(value, path)
  if (!downloadKinds.has(download.kind)) {
    throw new PublishedDataError(`${path}.kind`, 'pass or scenario')
  }
  requireText(download.key, `${path}.key`)
  requireText(download.file, `${path}.file`)
  requireNumber(download.bytes, `${path}.bytes`)
}

export function readDataIndex(json: unknown): DataIndex {
  const passes = listAt(recordAt(json, 'index').passes, 'index.passes')
  passes.forEach((value, passIndex) => {
    const path = `index.passes[${passIndex}]`
    const published = recordAt(value, path)
    requireHeader(published.header, `${path}.header`)
    listAt(published.scenarios, `${path}.scenarios`).forEach((entry, entryIndex) =>
      requireEntry(entry, `${path}.scenarios[${entryIndex}]`),
    )
    listAt(published.downloads, `${path}.downloads`).forEach((download, downloadIndex) =>
      requireDownload(download, `${path}.downloads[${downloadIndex}]`),
    )
  })
  return json as DataIndex
}

export function readScenarioResults(entry: ScenarioEntry, json: unknown): ScenarioResults {
  const path = entry.file
  const results = recordAt(json, path)
  requireScenario(results.scenario, `${path}.scenario`)
  requireText(results.savedAt, `${path}.savedAt`)
  recordAt(results.resultsByScale, `${path}.resultsByScale`)
  return json as ScenarioResults
}
