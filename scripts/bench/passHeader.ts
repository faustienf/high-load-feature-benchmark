import type {
  MeasuredEnvironment,
  MeasuredPass,
  PackageVersions,
  PassSource,
} from '../../src/results/passTypes.ts'
import { currentVersions, iframeBenchHarness, benchHarness } from '../../src/results/versions.ts'
import type { BenchOptions } from './options.ts'
import { isExperiment } from './options.ts'

export type HeaderInput = {
  options: Pick<BenchOptions, 'label' | 'frame' | 'viewport'>
  source: PassSource
  environment: MeasuredEnvironment
  libraries: Readonly<Record<string, PackageVersions>>
  workloadFingerprint: string
  react: string
  startedAt: Date
}

export type MeasuredHeader = Omit<MeasuredPass, 'scenarios'>

const shortCommitLength = 7

function datePartOf(moment: Date) {
  return moment.toISOString().slice(0, 10)
}

function timePartOf(moment: Date) {
  return moment.toISOString().slice(11, 19).replaceAll(':', '')
}

export function passIdOf(source: PassSource, startedAt: Date) {
  if (source.isDraft || source.commit === null) {
    return `draft-${datePartOf(startedAt)}-${timePartOf(startedAt)}`
  }
  return `${datePartOf(startedAt)}-${source.commit.slice(0, shortCommitLength)}`
}

function browserMajorOf(browser: string) {
  const [name = browser, version = ''] = browser.split(' ')
  const major = version.split('.')[0] ?? ''
  return major === '' ? name : `${name} ${major}`
}

export function passLabelOf(label: string | null, environment: MeasuredEnvironment) {
  if (label !== null) return label
  return `${browserMajorOf(environment.browser)} on ${environment.cpuModel ?? environment.os}`
}

export function passNoteOf(options: HeaderInput['options'], source: PassSource) {
  const parts = [
    'Measured with pnpm bench: a production build served cross-origin isolated, CPU slowdown through the DevTools protocol.',
  ]
  if (options.frame === 'iframe') {
    parts.push('Experiment: every run in an iframe of one /run/ page, as the Run page runs them.')
  } else {
    parts.push('A fresh browser context per run.')
  }
  if (isExperiment({ frame: 'top', viewport: options.viewport })) {
    parts.push(`Experiment: a ${options.viewport.width}x${options.viewport.height} viewport.`)
  }
  if (source.isDraft) {
    parts.push('Draft: measured from a dirty or commit-less tree, never published.')
  }
  return parts.join(' ')
}

export function measuredHeaderOf(input: HeaderInput): MeasuredHeader {
  const { options, source, environment } = input
  return {
    schemaVersion: 2,
    id: passIdOf(source, input.startedAt),
    label: passLabelOf(options.label, environment),
    harness: options.frame === 'iframe' ? iframeBenchHarness : benchHarness,
    note: passNoteOf(options, source),
    versions: { ...currentVersions },
    workloadFingerprint: input.workloadFingerprint,
    source,
    build: { mode: 'production', react: input.react, reactCompiler: true },
    environment,
    libraries: input.libraries,
  }
}
