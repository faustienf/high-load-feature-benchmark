import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { referenceTechnology } from '../src/harness/goldenCounts.ts'
import { readGolden } from './tech/countGate.ts'
import { approvedExceptionsOfMeta, loadCatalogMetas, packagesOfMeta } from './tech/loadMetas.ts'
import type { MetaRecord } from './tech/loadMetas.ts'
import { fillInMarker } from './tech/noteCheck.ts'
import {
  choosePaletteSlot,
  goldenRowIds,
  goldenRowNote,
  metaSourceOf,
  ownedPinProblem,
  publishedTechnologies,
  scaffoldFiles,
  similarIds,
  splitPackageSpec,
  validateDocsUrl,
  validatePackageSpecs,
  validateTechnologyId,
  variantNoteOf,
  variantNotesPrompt,
} from './tech/scaffold.ts'
import { exactVersionPattern } from './tech/steps.ts'
import {
  catalogIds,
  displayPath,
  noteFile,
  readManifest,
  technologiesDir,
} from './tech/technologyFolder.ts'
import { binary, runTool } from './tech/toolSteps.ts'

const usage = `usage: pnpm new-tech <id> --packages a,b --docs <url> [--label <name>] [--from <id>] [--dry-run]

  <id>        the folder name and the permanent results key, like mobx or tanstack-query
  --packages  the library packages, comma-separated, installed with pnpm add -E (name or name@version)
  --docs      the https docs of the library, used as homepage and in derived-values.md
  --label     the display name (default: the id)
  --from      copy an existing technology as a variant of it (packages default to its packages)
  --dry-run   print what would be installed and written, change nothing`

const kitImport = '../../kit/tech.ts'
const variantSkippedFiles = new Set(['meta.ts', 'counts.json'])

function stop(message: string): never {
  console.error(`new-tech: ${message}\n\n${usage}`)
  process.exit(2)
}

function readArguments() {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        packages: { type: 'string' },
        docs: { type: 'string' },
        label: { type: 'string' },
        from: { type: 'string' },
        'dry-run': { type: 'boolean', default: false },
        help: { type: 'boolean', default: false },
      },
    })
  } catch (error) {
    return stop(error instanceof Error ? error.message : String(error))
  }
}

const { values, positionals } = readArguments()
if (values.help) {
  console.log(usage)
  process.exit(0)
}
const [id, ...extra] = positionals
if (id === undefined || extra.length > 0) stop('name exactly one technology id')
const existing = catalogIds()
const idProblem =
  validateTechnologyId(id, existing) ??
  (existsSync(join(technologiesDir, id)) ? `src/technologies/${id} already exists` : null)
if (idProblem !== null) stop(idProblem)
if (values.docs === undefined) stop('--docs <https url> is required')
const docsProblem = validateDocsUrl(values.docs)
if (docsProblem !== null) stop(docsProblem)
const docs = values.docs

const catalogMetas = await loadCatalogMetas()
const sourceId = values.from
const source: MetaRecord | undefined =
  sourceId === undefined ? undefined : catalogMetas.get(sourceId)
if (sourceId !== undefined && source === undefined) {
  stop(`--from ${sourceId} is not in src/technologies; known: ${existing.join(', ')}`)
}
if (sourceId === referenceTechnology) {
  stop(
    '--from reference copies hand-written input comparison, which docs/fairness.md allows only in the baseline; copy a library port instead',
  )
}
const requested = (values.packages ?? '')
  .split(',')
  .map((spec) => spec.trim())
  .filter((spec) => spec.length > 0)
if (requested.length === 0 && source === undefined) stop('--packages <a,b> is required')
const packageProblem = validatePackageSpecs(requested)
if (packageProblem !== null) stop(packageProblem)

const packages = [
  ...new Set([...packagesOfMeta(source), ...requested.map((spec) => splitPackageSpec(spec).name)]),
]
const manifestBefore = readManifest()
const toInstall = requested.filter((spec) => {
  const { name, version } = splitPackageSpec(spec)
  const pin = manifestBefore.dependencies?.[name]
  return (
    pin === undefined || !exactVersionPattern.test(pin) || (version !== null && version !== pin)
  )
})
const pinProblem = ownedPinProblem(toInstall, id, catalogMetas, manifestBefore.dependencies ?? {})
if (pinProblem !== null) stop(pinProblem)

const golden = readGolden()
const published = publishedTechnologies()
const copiedExceptions = approvedExceptionsOfMeta(source)
console.log(
  goldenRowNote(
    id,
    golden,
    copiedExceptions.length === 0 || sourceId === undefined
      ? null
      : { exception: copiedExceptions.join(' and '), sourceId },
  ),
)
const similar = similarIds(id, [...goldenRowIds(golden), ...published], sourceId)
if (similar.length > 0) {
  console.log(
    `warning: ${id} contains or is contained in ${similar.join(', ')}, which ${similar.length === 1 ? 'has' : 'have'} a golden row or published results; if it ports the same library, use that id so E-GOLDEN and the published results apply, or make it a variant with --from`,
  )
}

const paletteSlot = choosePaletteSlot(id, catalogMetas, published)
if (paletteSlot === null) {
  stop('every palette slot is taken: add a slot to src/site/palette/slots.ts first')
}

const isDryRun = values['dry-run']
const installCommand = `pnpm add -E ${toInstall.join(' ')}`
if (toInstall.length > 0) {
  if (isDryRun) {
    console.log(`would run: ${installCommand}`)
  } else {
    console.log(`running: ${installCommand}`)
    const install = runTool('pnpm', ['add', '-E', ...toInstall])
    process.stdout.write(install.output)
    if (install.status !== 0) {
      console.error(`new-tech: ${installCommand} failed; nothing was written`)
      process.exit(1)
    }
  }
}

const versions = readManifest().dependencies ?? {}
const folder = join(technologiesDir, id)
const label = values.label ?? (typeof source?.label === 'string' ? `${source.label} (${id})` : id)
const generated = scaffoldFiles({
  id,
  label,
  packages,
  docs,
  paletteSlot,
  kitImport,
  versions,
  golden,
})

function variantFiles(fromId: string, meta: MetaRecord): Record<string, string | { copy: string }> {
  const sourceDir = join(technologiesDir, fromId)
  const copies = Object.fromEntries(
    readdirSync(sourceDir, { recursive: true, encoding: 'utf8' })
      .filter((file) => !variantSkippedFiles.has(file) && statSync(join(sourceDir, file)).isFile())
      .map((file) => [file, { copy: join(sourceDir, file) }]),
  )
  const sourceNote = join(sourceDir, noteFile)
  const variantMeta: MetaRecord = {
    ...meta,
    id,
    label,
    packages,
    homepage: docs,
    notes: variantNotesPrompt(fromId),
    variantOf: fromId,
    paletteSlot,
  }
  return {
    ...copies,
    'meta.ts': metaSourceOf(variantMeta, kitImport),
    [noteFile]: existsSync(sourceNote)
      ? variantNoteOf(readFileSync(sourceNote, 'utf8'), label, fromId)
      : (generated[noteFile] ?? ''),
  }
}

const files: Record<string, string | { copy: string }> =
  sourceId !== undefined && source !== undefined ? variantFiles(sourceId, source) : { ...generated }

if (isDryRun) {
  console.log(`would create ${displayPath(folder)} with palette slot ${paletteSlot}:`)
  for (const [file, content] of Object.entries(files)) {
    console.log(
      `  ${file}${typeof content === 'string' ? '' : ` (copied from ${displayPath(content.copy)})`}`,
    )
  }
  console.log(`then: pnpm verify:tech ${id} --browser-free`)
  process.exit(0)
}

mkdirSync(folder, { recursive: true })
const written: string[] = []
for (const [file, content] of Object.entries(files)) {
  const target = join(folder, file)
  mkdirSync(join(target, '..'), { recursive: true })
  if (typeof content === 'string') writeFileSync(target, content)
  else copyFileSync(content.copy, target)
  written.push(target)
}
const formatted = runTool(binary('prettier'), ['--write', '--log-level', 'warn', ...written])
if (formatted.status !== 0) process.stdout.write(formatted.output)

const installed = packages.map((name) => `${name}@${versions[name] ?? '?'}`).join(', ')
console.log(
  [
    `created ${displayPath(folder)}: ${Object.keys(files).join(', ')}`,
    `palette slot ${paletteSlot}${sourceId === undefined ? '' : `, variant of ${sourceId}`}`,
    `packages: ${installed || 'none'}`,
    '',
    sourceId === undefined
      ? 'next: implement store.ts and bindings.tsx (each notImplemented() names a missing piece),'
      : 'next: change the copied store.ts and bindings.tsx into the variant, rewrite meta.notes,',
    `fill in every ${fillInMarker} of ${noteFile}, and repeat`,
    `  pnpm verify:tech ${id} --browser-free`,
    'until it passes; then the Chrome count gate pins counts.json:',
    `  pnpm verify:tech ${id}`,
  ].join('\n'),
)
