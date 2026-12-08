import { relative, resolve } from 'node:path'
import { checkPassFiles } from './results/checkPassFiles.ts'
import type { FileVerdict } from './results/checkPassFiles.ts'
import { isUnderStray, passFilesIn, strayEntriesOf } from './results/passLocations.ts'
import type { StrayEntry } from './results/passLocations.ts'
import { workloadFingerprintOf } from './workloadFingerprint.ts'

const root = resolve(import.meta.dirname, '..')
const publishedPasses = 'results/passes'

const usage = `usage: pnpm results:check [--allow-draft] [<pass.json | pass folder | passes folder> ...]

  with no path       checks every pass in ${publishedPasses}
  --allow-draft      accepts a draft pass outside a results/passes folder`

function displayOf(file: string) {
  const fromRoot = relative(root, file)
  return fromRoot.startsWith('..') ? file : fromRoot
}

function runsOf(verdict: FileVerdict) {
  return (verdict.pass?.scenarios ?? []).reduce(
    (total, entry) =>
      total +
      Object.values(entry.resultsByScale).reduce(
        (sum, cells) =>
          sum + Object.values(cells).reduce((count, cell) => count + cell.runs.length, 0),
        0,
      ),
    0,
  )
}

function strayLineOf(stray: StrayEntry) {
  return `results: ${displayOf(stray.path)}: ${stray.problem}`
}

function describe(verdict: FileVerdict) {
  const where = displayOf(verdict.file)
  if (verdict.problem !== null) return `results: ${where}: ${verdict.problem}`
  const pass = verdict.pass
  const draft = pass?.schemaVersion === 2 && pass.source.isDraft ? ', draft' : ''
  return `results: ${where} OK (schema ${pass?.schemaVersion}${draft}, ${pass?.scenarios.length} scenarios, ${runsOf(verdict)} runs)`
}

const args = process.argv.slice(2)
if (args.includes('--help')) {
  console.log(usage)
  process.exit(0)
}
const unknownFlag = args.find((arg) => arg.startsWith('--') && arg !== '--allow-draft')
if (unknownFlag !== undefined) {
  console.error(`unknown option ${unknownFlag}\n\n${usage}`)
  process.exit(2)
}
const targets = args.filter((arg) => !arg.startsWith('--'))

try {
  const places = (targets.length === 0 ? [resolve(root, publishedPasses)] : targets).map(
    (target) => {
      const files = passFilesIn(target)
      const strays = strayEntriesOf(target)
      return { strays, files: files.filter((file) => !isUnderStray(file, strays)) }
    },
  )
  const strays = places.flatMap((place) => place.strays)
  const files = places.flatMap((place) => place.files)
  for (const stray of strays) console.error(strayLineOf(stray))
  if (files.length === 0) {
    if (strays.length > 0) process.exit(1)
    console.log('results: no pass to check')
    process.exit(0)
  }
  const verdicts = checkPassFiles(files, {
    allowDraft: args.includes('--allow-draft'),
    workloadFingerprint: workloadFingerprintOf(root),
  })
  for (const verdict of verdicts) {
    const line = describe(verdict)
    if (verdict.problem === null) console.log(line)
    else console.error(line)
  }
  if (strays.length > 0 || verdicts.some((verdict) => verdict.problem !== null)) process.exit(1)
} catch (error) {
  console.error(`results: ${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
}
