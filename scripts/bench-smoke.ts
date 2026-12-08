import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { passFilesIn } from './results/passLocations.ts'

const root = resolve(import.meta.dirname, '..')
const draftRejection = 'is never accepted in results/passes'
const smokeRun = [
  '--tech',
  'reference',
  '--users',
  '1',
  '--seconds',
  '1',
  '--scales',
  '1',
  '--cpu',
  '1,4',
  '--repeats',
  '1',
  '--allow-dirty',
]

const usage = `usage: pnpm bench:smoke [--work-dir <dir>] [--keep]

  runs pnpm bench on the smallest scenario at CPU ×1 and ×4 with --allow-dirty, checks the draft
  with results:check --allow-draft, checks that results:check rejects it inside a copy of
  results/passes, then deletes everything it wrote
  --work-dir <dir>   where to write (default: a new folder in the system temp folder)
  --keep             keep what it wrote`

class SmokeFailure extends Error {}

function readArgs(argv: readonly string[]) {
  if (argv.includes('--help')) return null
  const at = argv.indexOf('--work-dir')
  const workDir = at === -1 ? null : (argv[at + 1] ?? null)
  if (at !== -1 && workDir === null) throw new SmokeFailure('--work-dir needs a value')
  const known = new Set(['--work-dir', '--keep', workDir])
  const unknown = argv.find((arg) => !known.has(arg))
  if (unknown !== undefined) throw new SmokeFailure(`unknown option ${unknown}`)
  return { workDir: workDir === null ? null : resolve(workDir), keep: argv.includes('--keep') }
}

function runScript(script: string, args: readonly string[], isQuiet: boolean) {
  const result = spawnSync(process.execPath, [join(root, 'scripts', script), ...args], {
    cwd: root,
    encoding: 'utf8',
    stdio: isQuiet ? 'pipe' : 'inherit',
  })
  return { status: result.status, output: `${result.stdout ?? ''}${result.stderr ?? ''}` }
}

function expectStatus(step: string, status: number | null, expected: 'pass' | 'fail') {
  const isPass = status === 0
  if (isPass !== (expected === 'pass')) {
    throw new SmokeFailure(`${step}: expected it to ${expected}, it exited with ${status}`)
  }
  console.log(`bench:smoke: ${step}: ${expected === 'pass' ? 'passes' : 'rejects'} as expected`)
}

function smoke(workDir: string) {
  const out = join(workDir, 'out')
  const bench = runScript('bench.ts', [...smokeRun, '--out', out], false)
  expectStatus('pnpm bench on the smallest scenario', bench.status, 'pass')
  const [draft, ...others] = passFilesIn(out)
  if (draft === undefined || others.length > 0) {
    throw new SmokeFailure(`expected one pass in ${out}`)
  }
  const accepted = runScript('results-check.ts', ['--allow-draft', draft], true)
  console.log(accepted.output.trim())
  expectStatus('results:check --allow-draft on the draft', accepted.status, 'pass')
  const passesCopy = join(workDir, 'results', 'passes')
  cpSync(join(root, 'results', 'passes'), passesCopy, { recursive: true })
  const draftFolder = dirname(draft)
  cpSync(draftFolder, join(passesCopy, basename(draftFolder)), { recursive: true })
  const rejected = runScript('results-check.ts', ['--allow-draft', passesCopy], true)
  console.log(rejected.output.trim())
  expectStatus('results:check on a copy of results/passes with the draft', rejected.status, 'fail')
  if (!rejected.output.includes(draftRejection)) {
    throw new SmokeFailure(`the rejection does not say that a draft ${draftRejection}`)
  }
}

function cleanUp(workDir: string, isOwnFolder: boolean) {
  if (isOwnFolder) {
    rmSync(workDir, { recursive: true, force: true })
    return
  }
  for (const written of ['out', 'results']) {
    rmSync(join(workDir, written), { recursive: true, force: true })
  }
  if (existsSync(workDir) && readdirSync(workDir).length === 0) rmSync(workDir, { recursive: true })
}

try {
  const args = readArgs(process.argv.slice(2))
  if (args === null) {
    console.log(usage)
    process.exit(0)
  }
  const isOwnFolder = args.workDir === null
  const workDir = args.workDir ?? mkdtempSync(join(tmpdir(), 'state-bench-smoke-'))
  if (!isOwnFolder) {
    mkdirSync(workDir, { recursive: true })
    for (const written of ['out', 'results']) {
      if (existsSync(join(workDir, written))) {
        throw new SmokeFailure(`${join(workDir, written)} already exists`)
      }
    }
  }
  try {
    smoke(workDir)
    console.log('bench:smoke: PASS')
  } finally {
    if (args.keep) console.log(`bench:smoke: kept ${workDir}`)
    else cleanUp(workDir, isOwnFolder)
  }
} catch (error) {
  console.error(`bench:smoke: ${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
}
