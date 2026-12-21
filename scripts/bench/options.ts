import {
  defaultRepeats,
  defaultScenario,
  maxCpuSlowdown,
  maxScale,
  maxScoreRate,
  maxSeconds,
  maxUserCount,
  millisecondsPerSecond,
} from '../../src/core/scenario.ts'
import { benchViewport } from '../../src/results/environment.ts'
import type { PassScenario } from '../../src/results/passTypes.ts'
import { scenarioKeyOf } from '../../src/results/scenarioList.ts'
import { findPlannedScenario, publishedScenarioSet } from '../../src/results/scenarioSet.ts'
import type { PlannedScenario } from '../../src/results/scenarioSet.ts'
import { passFile, publishedPassesDirAbove } from '../results/passLocations.ts'

export const frameModes = ['top', 'iframe'] as const
export type FrameMode = (typeof frameModes)[number]

export type Viewport = { width: number; height: number }

export type BenchOptions = {
  technologies: readonly string[]
  plan: readonly PlannedScenario[]
  repeats: number
  out: string
  allowDirty: boolean
  frame: FrameMode
  viewport: Viewport
  headed: boolean
  label: string | null
}

export type ParsedOptions = { options: BenchOptions } | { help: true } | { error: string }

export const defaultOut = 'results/passes'
export const defaultViewport: Viewport = { ...benchViewport }
export const maxBenchRepeats = 10
const largestViewportSide = 4000

export const benchUsage = `usage: pnpm bench [options]

  --tech <ids>        technologies, comma separated, or all (default: all)
  --scenario <keys>   published scenarios, comma separated, or all (default: all):
                      ${publishedScenarioSet.map(({ key }) => key).join(', ')}
  --users <n>         a custom scenario instead: users (1-${maxUserCount}, default ${defaultScenario.userCount})
  --seconds <n>       custom scenario length (1-${maxSeconds}, default ${defaultScenario.durationMs / millisecondsPerSecond})
  --rate <n>          custom scenario end rate in score events/s (1-${maxScoreRate}, default ${defaultScenario.endScoreRate})
  --scales <list>     custom scenario app scales (1-${maxScale}, default ${defaultScenario.scale})
  --cpu <list>        CPU slowdowns: filters the published scenarios, or the custom ones (1-${maxCpuSlowdown})
  --repeats <n>       runs per cell (1-${maxBenchRepeats}, default ${defaultRepeats}); even repeats run in reverse order
  --out <dir>         passes directory to write <id>/pass.json into (default ${defaultOut})
  --allow-dirty       measure a dirty or commit-less tree; the pass is a draft
  --frame <mode>      top (default): a fresh context per run; iframe: one /run/ page hosts every run
  --viewport <WxH>    browser viewport (default ${defaultViewport.width}x${defaultViewport.height})
  --headed            show the browser window
  --label <text>      pass label (default: browser and CPU)`

const valueFlags = new Set([
  '--tech',
  '--scenario',
  '--users',
  '--seconds',
  '--rate',
  '--scales',
  '--cpu',
  '--repeats',
  '--out',
  '--frame',
  '--viewport',
  '--label',
])
const switchFlags = new Set(['--allow-dirty', '--headed', '--help'])
const customScenarioFlags = ['--users', '--seconds', '--rate', '--scales'] as const
const positiveInteger = /^[1-9]\d*$/
const viewportPattern = /^([1-9]\d*)x([1-9]\d*)$/

type RawOptions = { values: Map<string, string>; switches: Set<string> }

class OptionError extends Error {}

function readRaw(argv: readonly string[]): RawOptions {
  const values = new Map<string, string>()
  const switches = new Set<string>()
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index] ?? ''
    if (switchFlags.has(flag)) {
      switches.add(flag)
      continue
    }
    if (!valueFlags.has(flag)) throw new OptionError(`unknown option ${flag}`)
    const value = argv[index + 1]
    if (value === undefined || value.startsWith('--'))
      throw new OptionError(`${flag} needs a value`)
    if (values.has(flag)) throw new OptionError(`${flag} is given twice`)
    values.set(flag, value)
    index += 1
  }
  return { values, switches }
}

function integerIn(flag: string, text: string, max: number) {
  const number = Number(text)
  if (!positiveInteger.test(text) || number > max) {
    throw new OptionError(
      `${flag} must be a whole number from 1 to ${max}, got ${JSON.stringify(text)}`,
    )
  }
  return number
}

function listOf(flag: string, text: string) {
  const items = text.split(',').map((item) => item.trim())
  if (items.some((item) => item === '')) throw new OptionError(`${flag} has an empty item`)
  if (new Set(items).size !== items.length) throw new OptionError(`${flag} repeats an item`)
  return items
}

function integersOf(flag: string, text: string, max: number) {
  return listOf(flag, text).map((item) => integerIn(flag, item, max))
}

function readTechnologies(raw: RawOptions, catalogIds: readonly string[]) {
  const text = raw.values.get('--tech')
  if (text === undefined || text === 'all') return catalogIds
  const ids = listOf('--tech', text)
  const unknown = ids.find((id) => !catalogIds.includes(id))
  if (unknown !== undefined) {
    throw new OptionError(`--tech: no technology ${unknown}; known: ${catalogIds.join(', ')}`)
  }
  return ids
}

function readCpu(raw: RawOptions) {
  const text = raw.values.get('--cpu')
  return text === undefined ? null : integersOf('--cpu', text, maxCpuSlowdown)
}

function customPlan(raw: RawOptions, cpu: readonly number[] | null): PlannedScenario[] {
  const read = (flag: string, max: number, fallback: number) => {
    const text = raw.values.get(flag)
    return text === undefined ? fallback : integerIn(flag, text, max)
  }
  const seconds = read('--seconds', maxSeconds, defaultScenario.durationMs / millisecondsPerSecond)
  const userCount = read('--users', maxUserCount, defaultScenario.userCount)
  const endScoreRate = read('--rate', maxScoreRate, defaultScenario.endScoreRate)
  const scalesText = raw.values.get('--scales')
  const scales =
    scalesText === undefined
      ? [defaultScenario.scale]
      : integersOf('--scales', scalesText, maxScale)
  return (cpu ?? [1]).map((cpuSlowdown) => {
    const scenario: PassScenario = {
      durationMs: seconds * millisecondsPerSecond,
      startScoreRate: defaultScenario.startScoreRate,
      endScoreRate,
      userCount,
      cpuSlowdown,
    }
    return { key: scenarioKeyOf(scenario), scenario, scales: scales.toSorted((a, b) => a - b) }
  })
}

function publishedPlan(raw: RawOptions, cpu: readonly number[] | null): PlannedScenario[] {
  const text = raw.values.get('--scenario')
  const known = publishedScenarioSet.map(({ key }) => key)
  const keys = text === undefined || text === 'all' ? known : listOf('--scenario', text)
  const unknown = keys.find((key) => !known.includes(key))
  if (unknown !== undefined) {
    throw new OptionError(
      `--scenario: no published scenario ${unknown}; known: ${known.join(', ')}`,
    )
  }
  const chosen = publishedScenarioSet.filter(
    ({ key, scenario }) =>
      keys.includes(key) && (cpu === null || cpu.includes(scenario.cpuSlowdown)),
  )
  if (chosen.length === 0) throw new OptionError('--cpu leaves none of the chosen scenarios')
  return chosen
}

function readPlan(raw: RawOptions) {
  const cpu = readCpu(raw)
  const isCustom = customScenarioFlags.some((flag) => raw.values.has(flag))
  if (isCustom && raw.values.has('--scenario')) {
    throw new OptionError(`--scenario cannot be mixed with ${customScenarioFlags.join(', ')}`)
  }
  return isCustom ? customPlan(raw, cpu) : publishedPlan(raw, cpu)
}

function readViewport(raw: RawOptions): Viewport {
  const text = raw.values.get('--viewport')
  if (text === undefined) return defaultViewport
  const match = viewportPattern.exec(text)
  const width = Number(match?.[1])
  const height = Number(match?.[2])
  if (match === null || width > largestViewportSide || height > largestViewportSide) {
    throw new OptionError(
      `--viewport must be <width>x<height> in pixels, got ${JSON.stringify(text)}`,
    )
  }
  return { width, height }
}

function readFrame(raw: RawOptions): FrameMode {
  const text = raw.values.get('--frame') ?? 'top'
  const frame = frameModes.find((mode) => mode === text)
  if (frame === undefined) throw new OptionError(`--frame must be top or iframe, got ${text}`)
  return frame
}

export function parseBenchOptions(
  argv: readonly string[],
  catalogIds: readonly string[],
): ParsedOptions {
  try {
    const raw = readRaw(argv)
    if (raw.switches.has('--help')) return { help: true }
    const repeatsText = raw.values.get('--repeats')
    return {
      options: {
        technologies: readTechnologies(raw, catalogIds),
        plan: readPlan(raw),
        repeats:
          repeatsText === undefined
            ? defaultRepeats
            : integerIn('--repeats', repeatsText, maxBenchRepeats),
        out: raw.values.get('--out') ?? defaultOut,
        allowDirty: raw.switches.has('--allow-dirty'),
        frame: readFrame(raw),
        viewport: readViewport(raw),
        headed: raw.switches.has('--headed'),
        label: raw.values.get('--label') ?? null,
      },
    }
  } catch (error) {
    if (error instanceof OptionError) return { error: error.message }
    throw error
  }
}

export function isExperiment(options: Pick<BenchOptions, 'frame' | 'viewport'>) {
  return (
    options.frame !== 'top' ||
    options.viewport.width !== defaultViewport.width ||
    options.viewport.height !== defaultViewport.height
  )
}

export function nestedOutRefusalOf(out: string): string | null {
  if (publishedPassesDirAbove(out) === null) return null
  return `--out is inside a results/passes folder, which holds only <id>/${passFile}: pass results/passes itself, or a scratch dir`
}

export function publishingRefusalOf(
  options: Pick<BenchOptions, 'allowDirty' | 'frame' | 'viewport' | 'plan'>,
  passesDir: string,
): string | null {
  if (options.allowDirty) {
    return `a draft never goes into ${passesDir}: pass --out <scratch dir> with --allow-dirty`
  }
  if (isExperiment(options)) {
    return `an experiment (--frame iframe or --viewport) never goes into ${passesDir}: pass --out <scratch dir>`
  }
  const custom = options.plan.find((planned) => {
    const published = findPlannedScenario(planned.key)
    return (
      published === undefined || planned.scales.some((scale) => !published.scales.includes(scale))
    )
  })
  if (custom !== undefined) {
    return `a custom scenario (${custom.key}, scales ${custom.scales.join(', ')}) never goes into ${passesDir}: pass --out <scratch dir>, or pick published scenarios with --scenario`
  }
  return null
}
