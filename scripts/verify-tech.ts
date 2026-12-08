import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { goldenRowsFor } from '../src/harness/goldenCounts.ts'
import {
  isFailure,
  readGolden,
  readPinnedCountsOf,
  runCountGate,
  writeMeasuredCounts,
} from './tech/countGate.ts'
import type { MeasuredCounts } from './tech/countGate.ts'
import { errorCodeEntry, errorCodeList, errorCodeTable, verifySteps } from './tech/errorCodes.ts'
import type { Failure } from './tech/errorCodes.ts'
import {
  declaresLibraryTimerMeta,
  isHeldToReference,
  loadCatalogMetas,
  loadDefaultExport,
  recomputeExceptionOfMeta,
  timerMovedValuesOfMeta,
} from './tech/loadMetas.ts'
import { changedOutside } from './tech/manifestCheck.ts'
import { checkNoteAndManifest } from './tech/noteAndManifest.ts'
import {
  checkBoundaries,
  checkCompiler,
  checkMetaAndPackages,
  defaultStepContext,
} from './tech/steps.ts'
import type { CheckedSources } from './tech/steps.ts'
import { countsFile, displayPath, resolveTechnologyFolder } from './tech/technologyFolder.ts'
import type { TechnologyFolder } from './tech/technologyFolder.ts'
import {
  buildProduction,
  checkChunks,
  formatFolder,
  lintFolder,
  runContract,
  typecheckFolder,
} from './tech/toolSteps.ts'

const usage = `usage: pnpm verify:tech <id | path> [--browser-free] [--rewrite-counts]
       pnpm verify:tech --codes [--markdown]

  <id>              a folder in src/technologies, or a path to a technology folder
  --browser-free    stop before the production build and the Chrome count gate
  --rewrite-counts  pin the measured counts in counts.json even when they differ
  --codes           print every error code with its meaning and fix
  --markdown        with --codes, print the table docs/contract.md quotes`

const knownFlags = new Set([
  '--browser-free',
  '--rewrite-counts',
  '--codes',
  '--markdown',
  '--help',
])

type Options = { target: string; isBrowserFree: boolean; isRewrite: boolean }

type StepOutcome = { failure: Failure } | { note: string }

const stepCount = verifySteps.length - 1
const labelWidth = Math.max(...verifySteps.map((step) => step.length)) + 4

function stepLabel(step: number) {
  const name = verifySteps[step] ?? ''
  return `  ${step}/${stepCount} ${name} ${'.'.repeat(labelWidth - name.length)}`
}

function printFailure(failure: Failure) {
  const entry = errorCodeEntry(failure.code)
  const lines = [
    '',
    `${failure.code}  ${entry.meaning}`,
    `  where:    ${failure.where}`,
    `  problem:  ${failure.message}`,
  ]
  if (failure.expected !== undefined) lines.push(`  expected: ${failure.expected}`)
  if (failure.actual !== undefined) lines.push(`  actual:   ${failure.actual}`)
  for (const detail of failure.details ?? []) lines.push(`            ${detail}`)
  lines.push(`  fix:      ${entry.fix}`)
  console.log(lines.join('\n'))
}

function fail(failure: Failure): never {
  printFailure(failure)
  console.log(`\nFAIL ${failure.code} (pnpm verify:tech --codes lists every code)`)
  process.exit(failure.code === 'E-USAGE' ? 2 : 1)
}

function readOptions(argv: readonly string[]): Options {
  if (argv.includes('--help')) {
    console.log(usage)
    process.exit(0)
  }
  if (argv.includes('--codes')) {
    console.log(argv.includes('--markdown') ? errorCodeTable() : errorCodeList())
    process.exit(0)
  }
  const unknownFlag = argv.find((arg) => arg.startsWith('--') && !knownFlags.has(arg))
  const targets = argv.filter((arg) => !arg.startsWith('--'))
  const [target] = targets
  if (unknownFlag !== undefined || target === undefined || targets.length > 1) {
    console.log(usage)
    fail({
      code: 'E-USAGE',
      where: argv.join(' ') || '(no arguments)',
      message:
        unknownFlag === undefined ? 'name exactly one technology' : `unknown flag ${unknownFlag}`,
    })
  }
  return {
    target,
    isBrowserFree: argv.includes('--browser-free'),
    isRewrite: argv.includes('--rewrite-counts'),
  }
}

async function runStep(step: number, work: () => Promise<StepOutcome> | StepOutcome) {
  const startedAt = performance.now()
  process.stdout.write(stepLabel(step))
  const outcome = await work()
  const seconds = ((performance.now() - startedAt) / 1000).toFixed(1)
  if ('failure' in outcome) {
    console.log(` FAIL (${seconds} s)`)
    fail(outcome.failure)
  }
  console.log(` ${outcome.note} (${seconds} s)`)
}

function firstFailure(...checks: (() => Failure | null)[]): StepOutcome | null {
  for (const check of checks) {
    const failure = check()
    if (failure !== null) return { failure }
  }
  return null
}

const options = readOptions(process.argv.slice(2))
const resolved = resolveTechnologyFolder(options.target)
if ('code' in resolved) fail(resolved)
const folder: TechnologyFolder = resolved
const startedAt = performance.now()
console.log(`verify:tech ${folder.id} (${displayPath(folder.dir)})`)

const catalogMetas = await loadCatalogMetas()
let sources: CheckedSources = { meta: {}, packages: [], files: [], edges: [], warnings: [] }

await runStep(1, async () => {
  let loaded: unknown
  try {
    loaded = await loadDefaultExport(join(folder.dir, 'meta.ts'))
  } catch (error) {
    const reason = error instanceof Error ? error.message.split('\n')[0] : String(error)
    return {
      failure: { code: 'E-META', where: 'meta.ts', message: `meta.ts does not load: ${reason}` },
    }
  }
  const result = checkMetaAndPackages(defaultStepContext(folder, catalogMetas), loaded)
  if ('failure' in result) return result
  sources = result
  const packages = result.packages.length === 0 ? 'no packages' : result.packages.join(', ')
  const { length } = result.warnings
  const warnings = length === 0 ? '' : `, ${length} ${length === 1 ? 'warning' : 'warnings'} below`
  return { note: `ok, ${packages}${warnings}` }
})
for (const warning of sources.warnings) console.log(`        warning: ${warning}`)

await runStep(2, () => {
  const failure = checkBoundaries(folder, sources)
  return failure === null ? { note: `ok, ${sources.files.length} files` } : { failure }
})

await runStep(3, () => {
  const files = sources.files.map(({ file }) => file)
  return (
    firstFailure(
      () => typecheckFolder(folder, files),
      () => lintFolder(folder),
      () => formatFolder(folder),
      () => checkCompiler(sources.meta, sources.files),
    ) ?? { note: 'ok' }
  )
})

let leak: Failure | null = null

await runStep(4, () => {
  const contract = runContract(folder)
  leak = contract.leak
  return contract.contract === null ? { note: 'ok' } : { failure: contract.contract }
})

await runStep(5, () => (leak === null ? { note: 'ok' } : { failure: leak }))

const stored = readPinnedCountsOf(folder)
let pinned = isFailure(stored) ? null : stored
const browserSkip = !folder.isCatalog
  ? 'skipped, not in src/technologies'
  : options.isBrowserFree
    ? 'skipped, --browser-free'
    : null

await runStep(6, () => {
  if (browserSkip !== null) return { note: browserSkip }
  const buildFailure = buildProduction()
  if (buildFailure !== null) return { failure: buildFailure }
  const chunks = checkChunks(folder)
  return chunks.failure === null ? { note: `ok, ${chunks.summary}` } : { failure: chunks.failure }
})

let measured: MeasuredCounts | null = null

await runStep(7, () => {
  if (browserSkip !== null) return { note: browserSkip }
  const policy = {
    isHeldToReference: isHeldToReference(sources.meta),
    timerMovedValues: timerMovedValuesOfMeta(sources.meta),
  }
  const result = runCountGate(folder, policy, options.isRewrite)
  if ('failure' in result) return result
  measured = result
  pinned = result.pinned
  const total = result.pinned.cells.reduce((sum, cell) => sum + cell.counts.totals.recomputes, 0)
  const counts =
    result.change === 'unchanged'
      ? `${displayPath(result.file)} unchanged`
      : `${displayPath(result.file)} is ${result.change} once step 8 passes`
  return { note: `ok, ${result.pinned.cells.length} cells, ${total} recomputes in all, ${counts}` }
})

function changedFilesNote() {
  const changed = changedOutside(folder.dir)
  if (changed === null) return 'ok, no git history to list the changed files'
  if (changed.length === 0) return 'ok, nothing changed outside the folder'
  return `ok, but ${changed.length} changed outside the folder: ${changed.join(', ')}`
}

await runStep(8, () => {
  if (isFailure(stored) && pinned === null) return { failure: stored }
  const isMeasuredOnly = measured !== null && measured.change !== 'unchanged'
  const failure = checkNoteAndManifest({
    folder,
    meta: sources.meta,
    packages: sources.packages,
    catalogMetas,
    pinned,
    pinnedSource: isMeasuredOnly ? 'the Chrome count gate measured' : undefined,
  })
  return failure === null ? { note: changedFilesNote() } : { failure }
})

function writeCountsNote(counts: MeasuredCounts | null) {
  if (counts === null || counts.change === 'unchanged') return null
  writeMeasuredCounts(counts)
  return `${counts.change} ${displayPath(counts.file)}`
}

function reviewNotes() {
  const exception = recomputeExceptionOfMeta(sources.meta)
  const hasGoldenRow = goldenRowsFor(folder.id, readGolden()).length > 0
  const isSelfCertified = exception !== null && !hasGoldenRow
  const reviewed = existsSync(join(folder.dir, countsFile))
    ? `derived-values.md and ${countsFile}`
    : 'derived-values.md'
  const selfCertified = isSelfCertified
    ? `self-certified recomputes: ${folder.id} declares ${exception} and has no row in test/golden/counts.json, so a human must review its ${reviewed}`
    : null
  const timerMoved =
    declaresLibraryTimerMeta(sources.meta) && !hasGoldenRow
      ? `timer-moved values checked against the reference only: ${folder.id} declares library-timer and has no row in test/golden/counts.json, so a human must review the Library timer section of derived-values.md`
      : null
  const warnings =
    sources.warnings.length === 0
      ? null
      : `${sources.warnings.length} step 1 ${sources.warnings.length === 1 ? 'warning' : 'warnings'} a reviewer must check`
  return [selfCertified, timerMoved, warnings].filter((note) => note !== null)
}

const written = writeCountsNote(measured)
if (written !== null) console.log(`\n${written}`)
const seconds = ((performance.now() - startedAt) / 1000).toFixed(1)
console.log(`\n${[`PASS ${folder.id} in ${seconds} s`, ...reviewNotes()].join('; ')}`)
