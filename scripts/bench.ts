import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { keepDetailsOfPickedRun } from '../src/analysis/detailsRun.ts'
import { toMeasuredRun } from '../src/analysis/runRecord.ts'
import { spreadOf } from '../src/analysis/spread.ts'
import { librariesOf } from '../src/results/libraries.ts'
import { mapCells, withFailedRun, withRun } from '../src/results/passBuilder.ts'
import type { MeasuredPass } from '../src/results/passTypes.ts'
import { requireNoMachineWords } from '../src/results/privateText.ts'
import { runQueueOf } from '../src/results/runQueue.ts'
import type { RunTicket } from '../src/results/runQueue.ts'
import { validatePass } from '../src/results/validatePass.ts'
import {
  buildProduction,
  launchBenchBrowser,
  measureSentinelBaseline,
  openIframeHost,
  probeEnvironment,
  runCountGate,
  runTopLevel,
  startIsolatedPreview,
} from './bench/driver.ts'
import type { BenchBrowser, MeasuredRun, SentinelBaseline } from './bench/driver.ts'
import {
  measuredEnvironmentOf,
  privateWordsOfThisMachine,
  publicFactsOf,
  readMachineFacts,
} from './bench/machine.ts'
import {
  benchUsage,
  nestedOutRefusalOf,
  parseBenchOptions,
  publishingRefusalOf,
} from './bench/options.ts'
import type { BenchOptions } from './bench/options.ts'
import { measuredHeaderOf } from './bench/passHeader.ts'
import type { MeasuredHeader } from './bench/passHeader.ts'
import { decideSource, isSameTree, readTreeState } from './bench/source.ts'
import type { TreeState } from './bench/source.ts'
import { pinnedVersionsOf } from './buildFacts.ts'
import { isPublishedPassesDir, passFile } from './results/passLocations.ts'
import { isCountedAtRealtimeOnlyMeta, loadCatalogMetas, packagesOfMeta } from './tech/loadMetas.ts'
import { catalogIds } from './tech/technologyFolder.ts'
import { workloadFingerprintOf } from './workloadFingerprint.ts'

const root = resolve(import.meta.dirname, '..')
const benchDist = join(root, 'node_modules', '.cache', 'state-bench', 'dist')
const rejectedFolder = '.rejected'
const stagingPrefix = '.staging-'

type SourceSnapshot = { tree: TreeState; workloadFingerprint: string }

function stop(message: string): never {
  throw new Error(message)
}

function display(path: string) {
  const fromRoot = relative(root, path)
  return fromRoot.startsWith('..') ? path : fromRoot
}

function slowdownsOf(options: BenchOptions) {
  return [...new Set(options.plan.map(({ scenario }) => scenario.cpuSlowdown))]
    .filter((slowdown) => slowdown > 1)
    .sort((left, right) => left - right)
}

function runNodeScript(script: string) {
  execFileSync(process.execPath, [join(root, 'scripts', script)], {
    cwd: root,
    stdio: 'inherit',
  })
}

function ticketText(ticket: RunTicket, index: number, total: number) {
  return `[${index + 1}/${total}] ${ticket.key} scale ${ticket.scale} ${ticket.technology} repeat ${ticket.repeat}`
}

async function runGates(bench: BenchBrowser, origin: string, options: BenchOptions) {
  const metas = await loadCatalogMetas()
  for (const technology of options.technologies) {
    const isRealtimeOnly = isCountedAtRealtimeOnlyMeta(metas.get(technology))
    const problem = await runCountGate(
      bench.browser,
      origin,
      options.viewport,
      technology,
      isRealtimeOnly,
    )
    if (problem !== null) {
      stop(
        `${technology} fails the preflight count gate (${problem}): run pnpm verify:tech ${technology}`,
      )
    }
    console.log(`bench: count gate ${technology} pass`)
  }
  return metas
}

async function measureSafely(measure: () => Promise<MeasuredRun>): Promise<MeasuredRun> {
  try {
    return await measure()
  } catch (error) {
    const reason = error instanceof Error ? (error.message.split('\n')[0] ?? '') : String(error)
    return { outcome: { kind: 'failed', reason: `the driver failed: ${reason}` }, cpuRatio: null }
  }
}

type QueueResult = { pass: MeasuredPass; ratios: Map<number, number[]> }

async function runQueue(
  bench: BenchBrowser,
  origin: string,
  options: BenchOptions,
  header: MeasuredHeader,
  sentinel: SentinelBaseline | null,
): Promise<QueueResult> {
  const queue = runQueueOf(options.plan, options.technologies, options.repeats)
  const ratios = new Map<number, number[]>()
  let pass: MeasuredPass = { ...header, scenarios: [] }
  const host =
    options.frame === 'iframe'
      ? await openIframeHost(bench.browser, origin, options.viewport)
      : null
  try {
    for (const [index, ticket] of queue.entries()) {
      const measured = await measureSafely(() =>
        host === null
          ? runTopLevel(bench.browser, origin, options.viewport, ticket, sentinel)
          : host.run(ticket, sentinel),
      )
      const at = { scenario: ticket.scenario, scale: ticket.scale, technology: ticket.technology }
      const savedAt = new Date().toISOString()
      const { outcome } = measured
      if (outcome.kind === 'failed') {
        pass = withFailedRun(pass, at, savedAt)
        console.log(`${ticketText(ticket, index, queue.length)}: failed, ${outcome.reason}`)
        continue
      }
      const run = toMeasuredRun(
        outcome.summary,
        outcome.samples,
        outcome.played,
        outcome.measuredAt,
      )
      pass = withRun(pass, at, run, savedAt)
      if (measured.cpuRatio !== null) {
        const slowdown = ticket.scenario.cpuSlowdown
        ratios.set(slowdown, [...(ratios.get(slowdown) ?? []), measured.cpuRatio])
      }
      const lost = run.delivered < run.scheduled ? ', lost events' : ''
      console.log(`${ticketText(ticket, index, queue.length)}: done${lost}`)
    }
  } finally {
    await host?.close()
  }
  return { pass, ratios }
}

function requireNewFolder(folder: string) {
  if (existsSync(folder)) stop(`${display(folder)} already exists: a pass is never overwritten`)
}

function passText(pass: MeasuredPass) {
  return `${JSON.stringify(pass, null, 2)}\n`
}

function keepRejected(out: string, pass: MeasuredPass, problem: unknown): never {
  const folder = join(out, rejectedFolder)
  mkdirSync(folder, { recursive: true })
  const file = join(folder, `${pass.id}.json`)
  writeFileSync(file, passText(pass))
  const reason = problem instanceof Error ? problem.message : String(problem)
  stop(`the pass does not validate (${reason}); it is kept in ${display(file)}`)
}

function checkedPass(pass: MeasuredPass, isPublishing: boolean, machineWords: readonly string[]) {
  const checked = validatePass(pass, { allowDraft: pass.source.isDraft, isPublished: isPublishing })
  requireNoMachineWords(checked, machineWords)
  return checked
}

function sourceChangeOf(before: SourceSnapshot) {
  const tree = readTreeState(root)
  if (!isSameTree(before.tree, tree)) {
    return `the tree changed while measuring (commit ${before.tree.commit ?? 'none'} → ${tree.commit ?? 'none'}, ${before.tree.isDirty ? 'dirty' : 'clean'} → ${tree.isDirty ? 'dirty' : 'clean'}): the pass would claim a source it was not measured from`
  }
  if (workloadFingerprintOf(root) !== before.workloadFingerprint) {
    return 'the workload sources changed while measuring: the pass would claim a workload it was not measured with'
  }
  return null
}

function writePass(
  out: string,
  measured: MeasuredPass,
  isPublishing: boolean,
  machineWords: readonly string[],
) {
  let pass: MeasuredPass
  try {
    checkedPass(measured, isPublishing, machineWords)
    pass = mapCells(measured, keepDetailsOfPickedRun)
    checkedPass(pass, isPublishing, machineWords)
  } catch (problem) {
    keepRejected(out, measured, problem)
  }
  const folder = join(out, pass.id)
  requireNewFolder(folder)
  const staging = join(out, `${stagingPrefix}${pass.id}`)
  rmSync(staging, { recursive: true, force: true })
  mkdirSync(staging, { recursive: true })
  const stagedFile = join(staging, passFile)
  writeFileSync(stagedFile, passText(pass))
  try {
    const written: unknown = JSON.parse(readFileSync(stagedFile, 'utf8'))
    if (passText(written as MeasuredPass) !== passText(pass)) {
      throw new Error('the written file does not read back as the checked pass')
    }
    validatePass(written, { allowDraft: pass.source.isDraft, isPublished: isPublishing })
  } catch (problem) {
    rmSync(staging, { recursive: true, force: true })
    keepRejected(out, pass, problem)
  }
  renameSync(staging, folder)
  return join(folder, passFile)
}

function cpuRatiosOf(preflight: Map<number, number | null>, measured: Map<number, number[]>) {
  const ratios: Record<string, number> = {}
  for (const [slowdown, preflightRatio] of preflight) {
    const all = [
      ...(preflightRatio === null ? [] : [preflightRatio]),
      ...(measured.get(slowdown) ?? []),
    ]
    const median = spreadOf(all)?.median
    if (median !== undefined) ratios[String(slowdown)] = Math.round(median * 100) / 100
  }
  return ratios
}

async function bench(options: BenchOptions) {
  const before: SourceSnapshot = {
    tree: readTreeState(root),
    workloadFingerprint: workloadFingerprintOf(root),
  }
  const source = decideSource(before.tree, options.allowDirty)
  if ('refusal' in source) stop(source.refusal)
  const out = resolve(process.cwd(), options.out)
  const isPublishing = isPublishedPassesDir(out)
  const refusal =
    nestedOutRefusalOf(out) ?? (isPublishing ? publishingRefusalOf(options, display(out)) : null)
  if (refusal !== null) stop(refusal)
  const startedAt = new Date()
  const queueLength = runQueueOf(options.plan, options.technologies, options.repeats).length
  console.log(
    `bench: ${queueLength} runs, ${options.technologies.length} technologies, ${options.plan.length} scenarios, ${options.repeats} repeats${source.source.isDraft ? ', draft' : ''}`,
  )
  console.log('bench: production build')
  await buildProduction(root, benchDist)
  const server = await startIsolatedPreview(root, benchDist)
  const browser = await launchBenchBrowser(options.headed)
  let pass: MeasuredPass
  let machineWords: readonly string[] = []
  try {
    const metas = await runGates(browser, server.origin, options)
    const probe = await probeEnvironment(browser.browser, server.origin, options.viewport)
    const slowdowns = slowdownsOf(options)
    const sentinel =
      slowdowns.length === 0
        ? null
        : await measureSentinelBaseline(browser.browser, server.origin, options.viewport, slowdowns)
    if (sentinel !== null) {
      console.log(`bench: CPU slowdown sentinel accepted for ×${slowdowns.join(', ×')}`)
    }
    const pinned = pinnedVersionsOf(root)
    const environment = measuredEnvironmentOf({
      browserName: browser.name,
      browserVersion: browser.version,
      flags: browser.flags,
      machine: readMachineFacts(),
      probe,
      cpuRatios: {},
    })
    machineWords = privateWordsOfThisMachine(publicFactsOf(environment))
    const header = measuredHeaderOf({
      options,
      source: source.source,
      environment,
      libraries: librariesOf(
        options.technologies,
        (technology) => packagesOfMeta(metas.get(technology)),
        pinned,
      ),
      workloadFingerprint: before.workloadFingerprint,
      react: pinned.react ?? 'unknown',
      startedAt,
    })
    checkedPass({ ...header, scenarios: [] }, isPublishing, machineWords)
    requireNewFolder(join(out, header.id))
    const result = await runQueue(
      browser,
      server.origin,
      options,
      header,
      sentinel?.baseline ?? null,
    )
    pass = {
      ...result.pass,
      environment: {
        ...result.pass.environment,
        cpuRatios: cpuRatiosOf(sentinel?.ratios ?? new Map(), result.ratios),
      },
    }
  } finally {
    await browser.browser.close()
    await server.close()
  }
  const sourceChange = sourceChangeOf(before)
  if (sourceChange !== null) keepRejected(out, pass, sourceChange)
  const file = writePass(out, pass, isPublishing, machineWords)
  console.log(`bench: wrote ${display(file)}`)
  if (isPublishing) {
    runNodeScript('results-check.ts')
    runNodeScript('results-build.ts')
  }
}

const parsed = parseBenchOptions(process.argv.slice(2), catalogIds())
if ('help' in parsed) {
  console.log(benchUsage)
  process.exit(0)
}
if ('error' in parsed) {
  console.error(`bench: ${parsed.error}\n\n${benchUsage}`)
  process.exit(2)
}
try {
  await bench(parsed.options)
} catch (error) {
  console.error(`bench: ${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
}
