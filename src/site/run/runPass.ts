import type { BuildMode } from '../../harness/environment.ts'
import type { PageProbe } from '../../harness/environmentProbe.ts'
import type { BuildFacts } from '../../results/buildFacts.ts'
import { frameRateHzOf, timerResolutionMsOf } from '../../results/environment.ts'
import { librariesOf } from '../../results/libraries.ts'
import type { MeasuredEnvironment, MeasuredPass, Viewport } from '../../results/passTypes.ts'
import { currentVersions, labHarness } from '../../results/versions.ts'

export type RunPassHeader = Omit<MeasuredPass, 'scenarios'>

export type RunPassHeaderInput = {
  facts: BuildFacts
  buildMode: BuildMode
  browser: string
  os: string
  probe: PageProbe
  frame: Viewport
  technologies: readonly string[]
  packagesOf: (technology: string) => readonly string[]
  startedAt: Date
}

export const runPassPrefix = 'run'
export const deviceLabelPrefix = 'This device'

function datePartOf(moment: Date) {
  return moment.toISOString().slice(0, 10)
}

function timePartOf(moment: Date) {
  return moment.toISOString().slice(11, 19).replaceAll(':', '')
}

export function runPassIdOf(startedAt: Date) {
  return `${runPassPrefix}-${datePartOf(startedAt)}-${timePartOf(startedAt)}`
}

function browserMajorOf(browser: string) {
  const [name = browser, version = ''] = browser.split(' ')
  const major = version.split('.')[0] ?? ''
  return major === '' ? name : `${name} ${major}`
}

export function runPassLabelOf(browser: string, os: string) {
  return `${deviceLabelPrefix}: ${browserMajorOf(browser)} on ${os}`
}

export function runPassNoteOf(isDraft: boolean) {
  const parts = [
    'Measured on the Run page of this site, in this browser: every run in an iframe of one page, at CPU ×1, without browser flags.',
    'It stays in this browser and is never mixed with the published results.',
  ]
  if (isDraft) parts.push('The site was built from a dirty or commit-less tree.')
  return parts.join(' ')
}

export function runPassEnvironmentOf(
  input: Pick<RunPassHeaderInput, 'browser' | 'os' | 'probe' | 'frame'>,
): MeasuredEnvironment {
  const { probe } = input
  return {
    browser: input.browser,
    flags: [],
    os: input.os,
    cpuModel: null,
    memoryGb: null,
    viewport: { width: input.frame.width, height: input.frame.height },
    devicePixelRatio: probe.devicePixelRatio,
    crossOriginIsolated: probe.crossOriginIsolated,
    timerResolutionMs: timerResolutionMsOf(probe.timeReadings) ?? 0,
    isGcExposed: probe.isGcExposed,
    isPreciseMemoryInfo: probe.isPreciseMemoryInfo,
    rafHz: frameRateHzOf(probe.frameTimes) ?? 0,
    cpuRatios: {},
  }
}

export function runPassHeaderOf(input: RunPassHeaderInput): RunPassHeader {
  const { facts } = input
  return {
    schemaVersion: 2,
    id: runPassIdOf(input.startedAt),
    label: runPassLabelOf(input.browser, input.os),
    harness: labHarness,
    note: runPassNoteOf(facts.source.isDraft),
    versions: { ...currentVersions },
    workloadFingerprint: facts.workloadFingerprint,
    source: facts.source,
    build: {
      mode: input.buildMode,
      react: facts.packageVersions.react ?? 'unknown',
      reactCompiler: true,
    },
    environment: runPassEnvironmentOf(input),
    libraries: librariesOf(input.technologies, input.packagesOf, facts.packageVersions),
  }
}
