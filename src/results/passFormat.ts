import { maxCpuSlowdown, maxScale } from '../core/scenario.ts'
import { componentKinds, derivedNames } from '../core/types.ts'
import { browserTextPattern, knownChromeFlags } from './environment.ts'
import type {
  LegacyPass,
  MeasuredEnvironment,
  MeasuredPass,
  Pass,
  PassScenario,
  PassVersions,
  RunDetails,
  RunResult,
  RunSample,
  RunSummary,
  ScaleCell,
} from './passTypes.ts'
import type { Check } from './shapeChecks.ts'
import {
  PassFormatError,
  childPath,
  count,
  dictionary,
  exactly,
  finiteNumber,
  flag,
  isoTimestamp,
  listOf,
  nullable,
  sameShapeFor,
  shape,
  text,
} from './shapeChecks.ts'
import {
  currentVersions,
  legacySchemaVersion,
  measuredHarnesses,
  measuredSchemaVersion,
} from './versions.ts'

const scaleKey = /^[1-9]\d*$/
const scaleRange = `scale keys are integers from 1 to ${maxScale}`
const technologyId = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/

const optionalNumber = nullable(finiteNumber)

function requireScaleKey(key: string, path: string) {
  if (!scaleKey.test(key) || Number(key) > maxScale) throw new PassFormatError(path, scaleRange)
}

function requireTechnologyId(key: string, path: string) {
  if (!technologyId.test(key)) {
    throw new PassFormatError(path, 'technology ids are lowercase words joined by "-"')
  }
}

function allowAnyKey() {}

const checkPassScenario: Check<PassScenario> = shape({
  durationMs: count,
  startScoreRate: finiteNumber,
  endScoreRate: finiteNumber,
  userCount: count,
  cpuSlowdown: finiteNumber,
})

const checkRunSample: Check<RunSample> = shape({
  events: count,
  eventTimeMs: optionalNumber,
  loadPercent: finiteNumber,
  backlog: count,
  uiLatencyMs: optionalNumber,
})

const actualVsReference = sameShapeFor(['actual', 'reference'], count)

const checkRunSummary: Check<RunSummary> = shape({
  totals: sameShapeFor(
    ['events', 'sideEffects', 'mounts', 'renders', 'wastedRenders', 'recomputes'],
    count,
  ),
  renders: sameShapeFor(
    componentKinds,
    sameShapeFor(['mounts', 'renders', 'wastedRenders'], count),
  ),
  recomputes: sameShapeFor(derivedNames, actualVsReference),
  sideEffects: actualVsReference,
  delivery: sameShapeFor(['delivered', 'scheduled', 'deliveredBoardEvents'], count),
  mainThread: shape({ eventTimeMs: optionalNumber, peakLoadPercent: finiteNumber }),
  eventCost: shape({
    windowMs: finiteNumber,
    boardEventTimeMs: optionalNumber,
    appEventTimeMs: optionalNumber,
    filterSortEventTimeMs: optionalNumber,
  }),
  mount: nullable(shape({ timeMs: finiteNumber, heapMb: optionalNumber })),
  deriveMs: finiteNumber,
  app: sameShapeFor(['features', 'components', 'subscriptions', 'sideEffects'], count),
  mismatches: listOf(text),
  mismatchCount: count,
  maxLagMs: finiteNumber,
  uiLatencyMs: nullable(sameShapeFor(['p50', 'p95', 'max'], finiteNumber)),
  environment: shape({
    buildMode: text,
    isGcExposed: flag,
    isPreciseMemoryInfo: flag,
    isHighlighting: flag,
    wasHidden: flag,
  }),
})

const checkRunDetails: Check<RunDetails> = shape({
  samples: listOf(checkRunSample),
  summary: checkRunSummary,
})

const runResultFields = {
  boardEventTimeMs: optionalNumber,
  appEventTimeMs: optionalNumber,
  filterSortEventTimeMs: optionalNumber,
  endLoadPercent: optionalNumber,
  mountTimeMs: optionalNumber,
  mountHeapMb: optionalNumber,
  deriveMs: optionalNumber,
  delivered: count,
  scheduled: count,
  uiLatencyP95Ms: optionalNumber,
  mismatchCount: count,
  mismatches: listOf(text),
  wasHidden: flag,
  measuredAt: isoTimestamp,
  details: nullable(checkRunDetails),
}

const checkLegacyRun: Check<RunResult> = shape(runResultFields)

const checkMeasuredRun: Check<RunResult> = shape({ ...runResultFields, scenarioKey: text })

const scenarioListOf = (checkRun: Check<RunResult>) => {
  const checkScaleCell: Check<ScaleCell> = shape({
    runs: listOf(checkRun),
    failedRuns: count,
  })
  const checkResultsByScale = dictionary(
    requireScaleKey,
    dictionary(requireTechnologyId, checkScaleCell),
  )
  return listOf(
    shape({
      scenario: checkPassScenario,
      savedAt: isoTimestamp,
      resultsByScale: checkResultsByScale,
    }),
  )
}

const passBodyFields = {
  id: text,
  label: text,
  harness: text,
  note: text,
}

const checkPassBuild = shape({ mode: text, react: text, reactCompiler: flag })

const checkLibraries = dictionary(requireTechnologyId, dictionary(allowAnyKey, text))

const checkLegacyPass: Check<LegacyPass> = shape({
  schemaVersion: exactly(legacySchemaVersion),
  ...passBodyFields,
  build: checkPassBuild,
  environment: shape({ browser: text, os: text, machine: text }),
  libraries: checkLibraries,
  scenarios: scenarioListOf(checkLegacyRun),
})

const fingerprintPattern = /^sha256:[0-9a-f]{64}$/
const commitPattern = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/
const systemPattern = /^[A-Za-z][\w.()/ +-]{0,79}$/
const cpuModelPattern = /^[\w ()@.,/+-]{1,80}$/
const slowdownKey = /^[1-9]\d*$/

const matching =
  (pattern: RegExp, description: string): Check<string> =>
  (value, path) => {
    const checked = text(value, path)
    if (!pattern.test(checked)) {
      throw new PassFormatError(path, `expected ${description}, got ${JSON.stringify(checked)}`)
    }
    return checked
  }

const oneOf =
  <const Choice extends string>(choices: readonly Choice[]): Check<Choice> =>
  (value, path) => {
    const choice = choices.find((each) => each === value)
    if (choice === undefined) {
      throw new PassFormatError(
        path,
        `expected one of ${choices.join(', ')}, got ${JSON.stringify(value)}`,
      )
    }
    return choice
  }

const positiveNumber: Check<number> = (value, path) => {
  const number = finiteNumber(value, path)
  if (number <= 0) throw new PassFormatError(path, `expected a positive number, got ${number}`)
  return number
}

const positiveCount: Check<number> = (value, path) => {
  const number = count(value, path)
  if (number === 0) throw new PassFormatError(path, 'expected a positive integer, got 0')
  return number
}

const checkFlags: Check<string[]> = (value, path) => {
  const flags = listOf(text)(value, path)
  flags.forEach((each, index) => {
    if (!knownChromeFlags.includes(each)) {
      throw new PassFormatError(
        childPath(path, index),
        `unknown browser flag ${JSON.stringify(each)}`,
      )
    }
    if (flags.indexOf(each) !== index) {
      throw new PassFormatError(childPath(path, index), `repeats the flag ${each}`)
    }
  })
  return flags
}

function requireSlowdownKey(key: string, path: string) {
  if (!slowdownKey.test(key) || Number(key) < 2 || Number(key) > maxCpuSlowdown) {
    throw new PassFormatError(
      path,
      `CPU ratios are keyed by a slowdown from 2 to ${maxCpuSlowdown}`,
    )
  }
}

const checkMeasuredEnvironment: Check<MeasuredEnvironment> = shape({
  browser: matching(
    browserTextPattern,
    'a browser name and version such as "Chrome 143.0.7499.40"',
  ),
  flags: checkFlags,
  os: matching(systemPattern, 'an operating system name and version'),
  cpuModel: nullable(matching(cpuModelPattern, 'a CPU model name')),
  memoryGb: nullable(positiveCount),
  viewport: sameShapeFor(['width', 'height'], positiveCount),
  devicePixelRatio: positiveNumber,
  crossOriginIsolated: flag,
  timerResolutionMs: positiveNumber,
  isGcExposed: flag,
  isPreciseMemoryInfo: flag,
  rafHz: positiveNumber,
  cpuRatios: dictionary(requireSlowdownKey, positiveNumber),
})

const knownVersion =
  (current: number): Check<number> =>
  (value, path) => {
    const version = positiveCount(value, path)
    if (version > current) {
      throw new PassFormatError(
        path,
        `unknown version ${version}, this checkout knows 1 to ${current}`,
      )
    }
    return version
  }

const checkVersions: Check<PassVersions> = shape({
  workload: knownVersion(currentVersions.workload),
  harness: knownVersion(currentVersions.harness),
  analysis: knownVersion(currentVersions.analysis),
})

const checkMeasuredPass: Check<MeasuredPass> = shape({
  schemaVersion: exactly(measuredSchemaVersion),
  ...passBodyFields,
  harness: oneOf(measuredHarnesses),
  versions: checkVersions,
  workloadFingerprint: matching(fingerprintPattern, 'sha256: and 64 hex digits'),
  source: shape({
    commit: nullable(matching(commitPattern, 'a full commit SHA of 40 or 64 hex digits')),
    isDraft: flag,
  }),
  build: checkPassBuild,
  environment: checkMeasuredEnvironment,
  libraries: checkLibraries,
  scenarios: scenarioListOf(checkMeasuredRun),
})

const schemaVersionField = 'schemaVersion'

export const checkPassShape: Check<Pass> = (value, path) => {
  const schemaVersion: unknown =
    typeof value === 'object' && value !== null ? Reflect.get(value, schemaVersionField) : undefined
  if (schemaVersion === measuredSchemaVersion) return checkMeasuredPass(value, path)
  if (schemaVersion === legacySchemaVersion) return checkLegacyPass(value, path)
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return checkLegacyPass(value, path)
  }
  throw new PassFormatError(
    childPath(path, schemaVersionField),
    `expected ${legacySchemaVersion} or ${measuredSchemaVersion}, got ${JSON.stringify(schemaVersion)}`,
  )
}
