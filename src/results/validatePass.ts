import { getAppSize } from '../core/appLoad.ts'
import { createSchedule } from '../core/schedule.ts'
import {
  defaultScenario,
  maxCpuSlowdown,
  maxScoreRate,
  maxSeconds,
  maxUserCount,
  millisecondsPerSecond,
} from '../core/scenario.ts'
import {
  benchChromeFlags,
  benchViewport,
  cpuRatioTolerance,
  isCpuRatioAccepted,
} from './environment.ts'
import { loadPass } from './loadPass.ts'
import type { MeasuredPass, Pass, PassScenario, RunResult } from './passTypes.ts'
import { requireNoPrivateText } from './privateText.ts'
import { scenarioKeyOf } from './scenarioList.ts'
import { findPlannedScenario } from './scenarioSet.ts'
import { PassFormatError, childPath } from './shapeChecks.ts'
import { benchHarness, labHarness, legacyHarness, legacyPassId } from './versions.ts'

export type ValidationOptions = {
  allowDraft: boolean
  isPublished: boolean
}

type RunAt = {
  run: RunResult
  path: string
  scenario: PassScenario
  scale: number
}

const rootPath = 'pass'
const scheduledCountByKey = new Map<string, number>()

function pathOf(base: string, ...keys: readonly (string | number)[]) {
  return keys.reduce<string>((path, key) => childPath(path, key), base)
}

function scenarioPath(index: number) {
  return childPath(childPath(rootPath, 'scenarios'), index)
}

function requireWithin(value: number, low: number, high: number, path: string) {
  if (value < low || value > high) {
    throw new PassFormatError(path, `expected ${low} to ${high}, got ${value}`)
  }
}

function requireRunnableScenarios(pass: Pass) {
  pass.scenarios.forEach(({ scenario }, index) => {
    const path = childPath(scenarioPath(index), 'scenario')
    requireWithin(scenario.userCount, 1, maxUserCount, childPath(path, 'userCount'))
    requireWithin(scenario.cpuSlowdown, 1, maxCpuSlowdown, childPath(path, 'cpuSlowdown'))
    requireWithin(scenario.startScoreRate, 1, maxScoreRate, childPath(path, 'startScoreRate'))
    requireWithin(scenario.endScoreRate, 1, maxScoreRate, childPath(path, 'endScoreRate'))
    const durationPath = childPath(path, 'durationMs')
    requireWithin(
      scenario.durationMs,
      millisecondsPerSecond,
      maxSeconds * millisecondsPerSecond,
      durationPath,
    )
    if (scenario.durationMs % millisecondsPerSecond !== 0) {
      throw new PassFormatError(durationPath, 'expected whole seconds')
    }
    if (!Number.isInteger(scenario.cpuSlowdown)) {
      throw new PassFormatError(childPath(path, 'cpuSlowdown'), 'expected a whole slowdown')
    }
  })
}

function runsOf(pass: Pass): RunAt[] {
  return pass.scenarios.flatMap(({ scenario, resultsByScale }, index) => {
    const resultsPath = childPath(scenarioPath(index), 'resultsByScale')
    return Object.entries(resultsByScale).flatMap(([scale, cells]) =>
      Object.entries(cells).flatMap(([technology, cell]) => {
        const runsPath = pathOf(resultsPath, scale, technology, 'runs')
        return cell.runs.map((run, runIndex) => ({
          run,
          path: childPath(runsPath, runIndex),
          scenario,
          scale: Number(scale),
        }))
      }),
    )
  })
}

function scheduledCountOf(scenario: PassScenario, scale: number) {
  const key = JSON.stringify([scenario, scale])
  const known = scheduledCountByKey.get(key)
  if (known !== undefined) return known
  const counted = createSchedule({ ...defaultScenario, ...scenario, scale }).events.length
  scheduledCountByKey.set(key, counted)
  return counted
}

function requireLegacyIdentity(pass: Pass) {
  if (pass.schemaVersion !== 1) return
  if (pass.id !== legacyPassId || pass.harness !== legacyHarness) {
    throw new PassFormatError(
      childPath(rootPath, 'schemaVersion'),
      `schema 1 is only the migrated legacy pass (${legacyPassId}); every other pass is schema 2`,
    )
  }
}

function requirePlayedScenario(run: RunResult, path: string, scenario: PassScenario) {
  const expected = scenarioKeyOf(scenario)
  if (run.scenarioKey !== expected) {
    throw new PassFormatError(
      childPath(path, 'scenarioKey'),
      `the run played ${String(run.scenarioKey)}, not the ${expected} scenario it is filed under`,
    )
  }
}

function requireRunsOfTheirScenario(pass: Pass, runs: readonly RunAt[]) {
  for (const { run, path, scenario, scale } of runs) {
    if (pass.schemaVersion === 2) requirePlayedScenario(run, path, scenario)
    const scheduled = scheduledCountOf(scenario, scale)
    if (run.scheduled !== scheduled) {
      throw new PassFormatError(
        childPath(path, 'scheduled'),
        `${run.scheduled} events come from another scenario: this one schedules ${scheduled} at scale ${scale}`,
      )
    }
    if (run.details === null) continue
    const { summary } = run.details
    if (summary.delivery.scheduled !== scheduled) {
      throw new PassFormatError(
        pathOf(path, 'details', 'summary', 'delivery', 'scheduled'),
        `${summary.delivery.scheduled} events come from another scenario: this one schedules ${scheduled}`,
      )
    }
    const app = getAppSize(scale)
    const isSameApp = (Object.keys(app) as (keyof typeof app)[]).every(
      (key) => summary.app[key] === app[key],
    )
    if (!isSameApp) {
      throw new PassFormatError(
        pathOf(path, 'details', 'summary', 'app'),
        `the app size does not belong to scale ${scale}`,
      )
    }
  }
}

function requireDraftRule(pass: MeasuredPass, allowDraft: boolean) {
  const sourcePath = childPath(rootPath, 'source')
  if (pass.source.commit === null && !pass.source.isDraft) {
    throw new PassFormatError(sourcePath, 'a pass without a commit must be marked as a draft')
  }
  if (pass.source.isDraft && !allowDraft) {
    throw new PassFormatError(
      childPath(sourcePath, 'isDraft'),
      'a draft pass (measured from a dirty or commit-less tree) is never accepted in results/passes',
    )
  }
}

function requireProductionBuild(pass: MeasuredPass) {
  if (pass.build.mode !== 'production') {
    throw new PassFormatError(
      pathOf(rootPath, 'build', 'mode'),
      `a measured pass needs a production build, got ${JSON.stringify(pass.build.mode)}`,
    )
  }
}

function requireRunsInPassEnvironment(pass: MeasuredPass, runs: readonly RunAt[]) {
  for (const { run, path } of runs) {
    if (run.details === null) continue
    const environment = run.details.summary.environment
    const environmentPath = pathOf(path, 'details', 'summary', 'environment')
    if (environment.buildMode !== pass.build.mode) {
      throw new PassFormatError(
        childPath(environmentPath, 'buildMode'),
        `a ${environment.buildMode} run in a ${pass.build.mode} pass`,
      )
    }
    for (const key of ['isGcExposed', 'isPreciseMemoryInfo'] as const) {
      if (environment[key] !== pass.environment[key]) {
        throw new PassFormatError(
          childPath(environmentPath, key),
          'differs from the pass environment: one machine, one browser and one set of flags per pass',
        )
      }
    }
    if (environment.isHighlighting) {
      throw new PassFormatError(
        childPath(environmentPath, 'isHighlighting'),
        'a run with render highlighting is not a measurement',
      )
    }
    if (environment.wasHidden !== run.wasHidden) {
      throw new PassFormatError(
        childPath(environmentPath, 'wasHidden'),
        'differs from the wasHidden of its run',
      )
    }
  }
}

function slowdownsOf(pass: Pass) {
  return new Set(
    pass.scenarios.map(({ scenario }) => scenario.cpuSlowdown).filter((slowdown) => slowdown > 1),
  )
}

function requireRunPassRules(pass: MeasuredPass) {
  const environmentPath = childPath(rootPath, 'environment')
  pass.scenarios.forEach(({ scenario }, index) => {
    if (scenario.cpuSlowdown !== 1) {
      throw new PassFormatError(
        pathOf(scenarioPath(index), 'scenario', 'cpuSlowdown'),
        'a Run page pass runs at CPU ×1 only: a slowdown needs the CDP driver of pnpm bench',
      )
    }
  })
  if (pass.environment.flags.length > 0) {
    throw new PassFormatError(
      childPath(environmentPath, 'flags'),
      'a Run page pass sets no browser flags',
    )
  }
}

function requireBenchRules(pass: MeasuredPass) {
  const environmentPath = childPath(rootPath, 'environment')
  if (!pass.environment.crossOriginIsolated) {
    throw new PassFormatError(
      childPath(environmentPath, 'crossOriginIsolated'),
      'pnpm bench serves the runner page cross-origin isolated (COOP and COEP)',
    )
  }
  const missingFlag = benchChromeFlags.find((each) => !pass.environment.flags.includes(each))
  if (missingFlag !== undefined) {
    throw new PassFormatError(
      childPath(environmentPath, 'flags'),
      `misses the bench flag ${missingFlag}`,
    )
  }
}

function requireCpuRatios(pass: MeasuredPass) {
  const ratiosPath = pathOf(rootPath, 'environment', 'cpuRatios')
  const slowdowns = slowdownsOf(pass)
  for (const slowdown of slowdowns) {
    if (!Object.hasOwn(pass.environment.cpuRatios, String(slowdown))) {
      throw new PassFormatError(
        ratiosPath,
        `no measured CPU ratio for the CPU ×${slowdown} scenario`,
      )
    }
  }
  for (const [key, ratio] of Object.entries(pass.environment.cpuRatios)) {
    const keyPath = childPath(ratiosPath, key)
    if (!slowdowns.has(Number(key))) {
      throw new PassFormatError(keyPath, `no scenario of this pass runs at CPU ×${key}`)
    }
    if (!isCpuRatioAccepted(Number(key), ratio)) {
      throw new PassFormatError(
        keyPath,
        `the measured slowdown ×${ratio} is outside ±${cpuRatioTolerance * 100}% of ×${key}`,
      )
    }
  }
}

function requirePublishedRules(pass: MeasuredPass) {
  if (pass.harness !== benchHarness) {
    throw new PassFormatError(
      childPath(rootPath, 'harness'),
      `results/passes takes only pnpm bench passes, not ${pass.harness}: a pass measured on the Run page stays in its browser and a bench-iframe pass is an experiment`,
    )
  }
  const { width, height } = pass.environment.viewport
  if (width !== benchViewport.width || height !== benchViewport.height) {
    throw new PassFormatError(
      pathOf(rootPath, 'environment', 'viewport'),
      `results/passes takes the ${benchViewport.width}x${benchViewport.height} viewport only; ${width}x${height} is an experiment`,
    )
  }
  pass.scenarios.forEach(({ scenario, resultsByScale }, index) => {
    const key = scenarioKeyOf(scenario)
    const planned = findPlannedScenario(key)
    if (planned === undefined) {
      throw new PassFormatError(
        childPath(scenarioPath(index), 'scenario'),
        `results/passes takes the published scenarios only, not ${key}`,
      )
    }
    const extraScale = Object.keys(resultsByScale).find(
      (scale) => !planned.scales.includes(Number(scale)),
    )
    if (extraScale !== undefined) {
      throw new PassFormatError(
        pathOf(scenarioPath(index), 'resultsByScale', extraScale),
        `scale ${extraScale} is not part of the published ${key} scenario`,
      )
    }
  })
}

function requireMeasuredRules(
  pass: MeasuredPass,
  runs: readonly RunAt[],
  options: ValidationOptions,
) {
  requireDraftRule(pass, options.allowDraft && !options.isPublished)
  requireProductionBuild(pass)
  requireRunsInPassEnvironment(pass, runs)
  if (pass.harness === labHarness) requireRunPassRules(pass)
  else requireBenchRules(pass)
  requireCpuRatios(pass)
  if (options.isPublished) requirePublishedRules(pass)
}

function loadKnownPass(json: unknown): Pass {
  const pass = loadPass(json)
  requireNoPrivateText(json, rootPath)
  requireLegacyIdentity(pass)
  return pass
}

function requireConsistentPass(pass: Pass, options: ValidationOptions) {
  requireRunnableScenarios(pass)
  const runs = runsOf(pass)
  requireRunsOfTheirScenario(pass, runs)
  if (pass.schemaVersion === 2) requireMeasuredRules(pass, runs, options)
}

export function validatePass(json: unknown, options: ValidationOptions): Pass {
  const pass = loadKnownPass(json)
  requireConsistentPass(pass, options)
  return pass
}

export function validateRunPass(json: unknown): MeasuredPass {
  const pass = loadKnownPass(json)
  if (pass.schemaVersion === 1) {
    throw new PassFormatError(
      rootPath,
      'this is the published legacy pass; This device takes only results measured on the Run page',
    )
  }
  if (pass.harness !== labHarness) {
    throw new PassFormatError(
      childPath(rootPath, 'harness'),
      `this is a ${pass.harness} pass of pnpm bench; This device takes only results measured on the Run page`,
    )
  }
  requireConsistentPass(pass, { allowDraft: true, isPublished: false })
  return pass
}
