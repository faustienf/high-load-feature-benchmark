import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { defaultScenario } from '../../src/core/scenario.ts'
import { derivedNames } from '../../src/core/types.ts'
import {
  libraryTimerException,
  storePieceName,
  technologyHookNames,
} from '../../src/kit/contractNames.ts'
import {
  goldenRowsFor,
  goldenRunAt,
  recordOnlyRows,
  referenceTechnology,
} from '../../src/harness/goldenCounts.ts'
import type { GoldenCounts } from '../../src/harness/goldenCounts.ts'
import {
  fallbackSlotOf,
  firstFreeSlotOf,
  isPaletteSlot,
} from '../../src/site/palette/slotChoice.ts'
import type { MetaRecord } from './loadMetas.ts'
import { packagesOfMeta } from './loadMetas.ts'
import { isHttpsUrl, packageNamePattern } from './metaCheck.ts'
import { fillInMarker, libraryTimerHeading, profileHeading, totalLabel } from './noteCheck.ts'
import { sharedPackages } from './steps.ts'
import { maxTechnologyIdLength, repoRoot, technologyIdPattern } from './technologyFolder.ts'

export type ScaffoldInput = {
  id: string
  label: string
  packages: readonly string[]
  docs: string
  paletteSlot: number
  kitImport: string
  versions: Readonly<Record<string, string>>
  golden: GoldenCounts
}

export type ScaffoldFiles = Readonly<Record<string, string>>

const passesDir = join(repoRoot, 'results/passes')

const hookResults: Readonly<Record<(typeof technologyHookNames)[number], string>> = {
  usePresenceCounts: 'PresenceCounts',
  useTotalScore: 'number',
  useFollowedOnline: 'number',
  useVisibleStats: 'VisibleStats',
  useUnread: 'number',
  useClock: 'number',
  useFilterBar: '{ filter: Filter; sort: SortKey }',
  useVisibleIds: 'readonly number[]',
  useCard: 'CardData',
  useTopIds: 'readonly number[]',
  useLeaderboardRow: '{ name: string; score: number }',
  useSelected: 'SelectedDetails | null',
  useFeatureBucket: 'number',
  useFeatureStatus: 'FeatureStatus',
  useFeatureData: 'number',
}

const hookParameters: Readonly<Partial<Record<(typeof technologyHookNames)[number], string>>> = {
  useCard: '_id: number',
  useLeaderboardRow: '_id: number',
  useFeatureBucket: '_featureId: number',
  useFeatureStatus: '_featureId: number',
  useFeatureData: '_featureId: number',
}

const hookTypes = [
  'CardData',
  'FeatureStatus',
  'Filter',
  'PresenceCounts',
  'SelectedDetails',
  'SortKey',
  'VisibleStats',
]

const checklist = [
  'Memoization tool: does the library export one, and is it used for every value it applies to?',
  'Middle layer on lists: are the visible and followed user lists kept stable, so a write to an unrelated user recomputes nothing downstream?',
  'Duplicate subscribers: is any value computed by two subscribers?',
  'Repeated binding calls: does the binding call a selector again in render or after the commit, like useSyncExternalStore without a selector cache?',
  'Unmount delays: does the library keep subscriptions or caches alive after unmount?',
]

export function camelCaseOf(id: string) {
  return id.replaceAll(/-(\w)/g, (_, letter: string) => letter.toUpperCase())
}

export function pascalCaseOf(id: string) {
  return id
    .split('-')
    .map((word) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`)
    .join('')
}

export function validateTechnologyId(id: string, existing: readonly string[]): string | null {
  if (!technologyIdPattern.test(id)) {
    return `the id ${JSON.stringify(id)} must be lowercase words of letters and digits joined by hyphens, starting with a letter`
  }
  if (id.length > maxTechnologyIdLength)
    return `the id must be at most ${maxTechnologyIdLength} characters`
  if (existing.includes(id)) return `src/technologies/${id} already exists`
  return null
}

export function validateDocsUrl(docs: string): string | null {
  return isHttpsUrl(docs) ? null : `--docs must be an https URL, got ${JSON.stringify(docs)}`
}

export function splitPackageSpec(spec: string): { name: string; version: string | null } {
  const at = spec.lastIndexOf('@')
  if (at <= 0) return { name: spec, version: null }
  return { name: spec.slice(0, at), version: spec.slice(at + 1) }
}

export function validatePackageSpecs(specs: readonly string[]): string | null {
  for (const spec of specs) {
    const { name } = splitPackageSpec(spec)
    if (!packageNamePattern.test(name)) return `${JSON.stringify(spec)} is not an npm package name`
    if (sharedPackages.has(name)) return `${name} belongs to the app; list only library packages`
  }
  const names = specs.map((spec) => splitPackageSpec(spec).name)
  if (new Set(names).size !== names.length) return 'a package is listed twice'
  return null
}

export function goldenRowIds(golden: GoldenCounts): string[] {
  return [...new Set(golden.runs.map(({ row }) => row))].sort()
}

const timerApprovalRule =
  'its timerMovedValues need the owner, who adds them to timerMovedApprovals in src/harness/goldenCounts.ts, or E-META fails'

const selfCertifiedRule = `its recomputes must equal the reference; declaring no-input-memo or fixed-inputs instead needs the human's approval first, because then nothing else checks them, and declaring library-timer means ${timerApprovalRule}`

export function goldenRowNote(
  id: string,
  golden: GoldenCounts,
  copied: { exceptions: readonly string[]; sourceId: string } | null = null,
): string {
  if (goldenRowsFor(id, golden).length > 0) {
    return `golden row: test/golden/counts.json has a ${id} row, so the port must match it in every cell (E-GOLDEN)`
  }
  if (copied !== null) {
    const timerNote = copied.exceptions.includes(libraryTimerException)
      ? `; ${timerApprovalRule}`
      : ''
    return `golden row: none for ${id}, and it copies ${copied.exceptions.join(' and ')} from ${copied.sourceId}, so its recomputes are self-certified: ask the human before keeping the exception${timerNote}`
  }
  if (recordOnlyRows.includes(id)) {
    return `golden row: test/golden/counts.json has a ${id} row, but it only records the legacy port, which broke docs/fairness.md; the port follows the rules and is never compared with that row, so ${selfCertifiedRule}`
  }
  return `golden row: none for ${id}, so ${selfCertifiedRule}`
}

export function similarIds(id: string, known: Iterable<string>, sourceId?: string): string[] {
  const ids = [...new Set(known)]
  if (ids.includes(id)) return []
  return ids.filter((each) => each !== sourceId && (each.includes(id) || id.includes(each))).sort()
}

export function ownedPinProblem(
  toInstall: readonly string[],
  ownId: string,
  catalogMetas: ReadonlyMap<string, MetaRecord>,
  pins: Readonly<Record<string, string>>,
): string | null {
  for (const spec of toInstall) {
    const { name, version } = splitPackageSpec(spec)
    const owner = [...catalogMetas].find(
      ([other, meta]) => other !== ownId && packagesOfMeta(meta).includes(name),
    )?.[0]
    if (owner === undefined) continue
    const pin = pins[name] ?? 'its current pin'
    const reuse = version === null ? '' : `; pass ${name} without @${version} to reuse ${pin}`
    return `${name} belongs to ${owner} (pinned at ${pin}), and a technology never changes the pin of another technology's package${reuse}`
  }
  return null
}

export function variantNotesPrompt(sourceId: string) {
  return `${fillInMarker} One paragraph shown in Libraries on the results page: how this variant lays out state and computes derived values, and what it changes against ${sourceId}.`
}

export function publishedTechnologies(): Set<string> {
  const technologies = new Set<string>()
  for (const pass of readdirSync(passesDir, { withFileTypes: true })) {
    if (!pass.isDirectory()) continue
    const file = join(passesDir, pass.name, 'pass.json')
    const libraries: unknown = Reflect.get(
      JSON.parse(readFileSync(file, 'utf8')) as object,
      'libraries',
    )
    if (typeof libraries !== 'object' || libraries === null) continue
    for (const technology of Object.keys(libraries)) technologies.add(technology)
  }
  return technologies
}

export function choosePaletteSlot(
  id: string,
  catalogMetas: ReadonlyMap<string, MetaRecord>,
  published: ReadonlySet<string> = publishedTechnologies(),
): number | null {
  const taken = new Set<number>()
  for (const [technology, meta] of catalogMetas) {
    if (technology !== id && typeof meta.paletteSlot === 'number') taken.add(meta.paletteSlot)
  }
  const own = catalogMetas.get(id)?.paletteSlot
  if (typeof own === 'number' && isPaletteSlot(own) && !taken.has(own)) return own
  if (published.has(id)) {
    const shown = fallbackSlotOf(id, taken)
    if (!taken.has(shown)) return shown
  }
  return firstFreeSlotOf(taken)
}

function quoted(value: string) {
  return `'${value.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`
}

const metaFieldOrder = [
  'id',
  'label',
  'packages',
  'homepage',
  'equalityTools',
  'notes',
  'variantOf',
  'exceptions',
  'timerMovedValues',
  'paletteSlot',
]

export function metaSourceOf(meta: MetaRecord, kitImport: string) {
  const fields = metaFieldOrder
    .filter((key) => meta[key] !== undefined)
    .map((key) => `  ${key}: ${JSON.stringify(meta[key])},`)
  return [
    `import { defineTechnology } from ${quoted(kitImport)}`,
    '',
    'export default defineTechnology({',
    ...fields,
    '})',
    '',
  ].join('\n')
}

function metaSource(input: ScaffoldInput) {
  return metaSourceOf(
    {
      id: input.id,
      label: input.label,
      packages: input.packages,
      homepage: input.docs,
      equalityTools: [],
      paletteSlot: input.paletteSlot,
    },
    input.kitImport,
  )
}

function storeSource(input: ScaffoldInput) {
  const name = pascalCaseOf(input.id)
  return [
    `import { notImplemented } from ${quoted(input.kitImport)}`,
    `import type { CreateStore, Derive } from ${quoted(input.kitImport)}`,
    '',
    `export type ${name}Handles = {`,
    '  readonly derive: Derive',
    '}',
    '',
    `export const create${name}Store: CreateStore<${name}Handles> = () =>`,
    `  notImplemented('${storePieceName}')`,
    '',
  ].join('\n')
}

function hookSource(hook: (typeof technologyHookNames)[number]) {
  return [
    `function ${hook}(${hookParameters[hook] ?? ''}): ${hookResults[hook]} {`,
    '  useHandles()',
    `  return notImplemented('${hook}')`,
    '}',
  ].join('\n')
}

function bindingsSource(input: ScaffoldInput) {
  const name = pascalCaseOf(input.id)
  return [
    `import { createHandlesContext, defineBindings, notImplemented } from ${quoted(input.kitImport)}`,
    'import type {',
    ...hookTypes.map((type) => `  ${type},`),
    `} from ${quoted(input.kitImport)}`,
    `import { create${name}Store } from './store.ts'`,
    `import type { ${name}Handles } from './store.ts'`,
    '',
    `const { Provider, useHandles } = createHandlesContext<${name}Handles>('${name}Handles')`,
    '',
    technologyHookNames.map(hookSource).join('\n\n'),
    '',
    `const ${camelCaseOf(input.id)}Bindings = defineBindings({`,
    `  createStore: create${name}Store,`,
    '  Provider,',
    ...technologyHookNames.map((hook) => `  ${hook},`),
    '})',
    '',
    `export default ${camelCaseOf(input.id)}Bindings`,
    '',
  ].join('\n')
}

function grouped(value: number) {
  return value.toLocaleString('en-US')
}

function referenceProfile(golden: GoldenCounts) {
  const [row] = goldenRowsFor(referenceTechnology, golden)
  const cell = { users: defaultScenario.userCount, scale: defaultScenario.scale }
  const run = row === undefined ? undefined : goldenRunAt(row, cell, golden)
  if (run === undefined) throw new Error('the golden counts have no reference profile')
  return run.counts
}

export function noteSource(input: ScaffoldInput) {
  const counts = referenceProfile(input.golden)
  const packages = input.packages.map(
    (name) => `\`${name}@${input.versions[name] ?? 'pinned version'}\``,
  )
  return [
    `# Derived values: ${input.label}`,
    '',
    `Packages: ${packages.length === 0 ? 'none' : packages.join(', ')}. Docs: <${input.docs}>`,
    '',
    'How each of the seven derived values is computed, what keeps it stable and how often it is',
    'recomputed at 400 users, scale 1. pnpm verify:tech checks the pinned versions above, a docs link in',
    'each row of the table, every exception in meta.ts, that the arithmetic of each profile line',
    'computes the count after its last `=`, the count that counts.json pins, and that the Total adds up',
    'the lines.',
    '',
    '| Derived value | Computed with | Kept stable by | Docs for the pinned version |',
    '| --- | --- | --- | --- |',
    ...derivedNames.map(
      (name) => `| \`${name}\` | ${fillInMarker} | ${fillInMarker} | ${fillInMarker} |`,
    ),
    '',
    '## Exceptions',
    '',
    `${fillInMarker} None, or each exception listed in meta.ts and why the library needs it; library-timer also needs timerMovedValues in meta.ts and a \`${libraryTimerHeading}\` section that names them.`,
    '',
    profileHeading,
    '',
    `The scenario delivers ${grouped(counts.deliveredBoardEvents)} board events. The reference recomputes each value only when one`,
    'of its inputs changes:',
    '',
    '| Derived value | Reference |',
    '| --- | --- |',
    ...derivedNames.map(
      (name) => `| \`${name}\` | ${grouped(counts.recomputes[name].reference)} |`,
    ),
    `| Total | ${grouped(counts.totals.recomputes)} |`,
    '',
    'The arithmetic for this library: one line per value and a total, each ending in `= <count>` and',
    'worked out from the event counts. Every number left of the last `=` is an operand of x, ×, +, -, −',
    'and parentheses; inline code, links and parentheses without digits are prose:',
    '',
    ...derivedNames.map((name) => `- \`${name}\`: ${fillInMarker}`),
    `- ${totalLabel}: ${fillInMarker}`,
    '',
    '## Checklist',
    '',
    ...checklist.map((question) => `- ${question} ${fillInMarker}`),
    '',
  ].join('\n')
}

export function scaffoldFiles(input: ScaffoldInput): ScaffoldFiles {
  return {
    'meta.ts': metaSource(input),
    'store.ts': storeSource(input),
    'bindings.tsx': bindingsSource(input),
    'derived-values.md': noteSource(input),
  }
}

export function variantNoteOf(sourceNote: string, label: string, sourceId: string) {
  const [, ...rest] = sourceNote.split('\n')
  const variant = [
    '## Variant',
    '',
    `${fillInMarker} What this variant changes against \`${sourceId}\`, why a reader would pick it, and`,
    'how its counts differ from the source port.',
    '',
  ]
  const body = rest.join('\n')
  const firstSection = body.indexOf('\n## ')
  const intro = firstSection === -1 ? body : body.slice(0, firstSection + 1)
  const sections = firstSection === -1 ? '' : body.slice(firstSection + 1)
  return [`# Derived values: ${label}`, intro.trimEnd(), '', ...variant, sections].join('\n')
}
