import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { derivedNames } from '../../src/core/types.ts'
import { approvedTimerMovedValuesOf } from '../../src/harness/goldenCounts.ts'
import {
  declaresLibraryTimer,
  libraryTimerException,
  recomputeExceptions,
  technologyExceptions,
} from '../../src/kit/contractNames.ts'
import { isPaletteSlot } from '../../src/site/palette/slotChoice.ts'
import { paletteSlots } from '../../src/site/palette/slots.ts'
import type { Failure } from './errorCodes.ts'
import { isDerivedName, timerMovedValuesOfMeta } from './loadMetas.ts'
import type { MetaRecord } from './loadMetas.ts'
import { fillInMarker } from './noteCheck.ts'
import { allowedGlobals, forbiddenApis } from './sourceChecks.ts'
import {
  dataFiles,
  requiredFiles,
  technologyIdPattern,
  unexpectedFilesOf,
} from './technologyFolder.ts'
import type { TechnologyFolder } from './technologyFolder.ts'

export const packageNamePattern = /^(?:@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*$/

const metaKeys = new Set([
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
])

export type MetaContext = {
  catalogMetas: ReadonlyMap<string, MetaRecord>
}

export function isHttpsUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

function metaFailure(where: string, message: string, expected?: string, actual?: unknown): Failure {
  return {
    code: 'E-META',
    where: `meta.ts: ${where}`,
    message,
    expected,
    actual: actual === undefined ? undefined : JSON.stringify(actual),
  }
}

export function folderLayoutFailure(folder: TechnologyFolder): Failure | null {
  const missing = requiredFiles.filter((file) => !existsSync(join(folder.dir, file)))
  if (missing.length > 0) {
    return {
      code: 'E-META',
      where: folder.id,
      message: `the folder has no ${missing.join(', ')}`,
      expected: requiredFiles.join(', '),
    }
  }
  const unexpected = unexpectedFilesOf(folder.dir)
  const [first] = unexpected
  if (first === undefined) return null
  return {
    code: 'E-META',
    where: `${folder.id}/${first}`,
    message: `the folder holds ${unexpected.join(', ')}, which verify:tech does not check`,
    expected: `TypeScript sources (.ts, .tsx, no declaration or test files), ${dataFiles.join(' and ')}`,
  }
}

function checkPackages(packages: unknown): Failure | null {
  if (!Array.isArray(packages))
    return metaFailure('packages', 'packages must be a list of package names')
  const seen = new Set<string>()
  for (const [index, name] of packages.entries()) {
    if (typeof name !== 'string' || !packageNamePattern.test(name)) {
      return metaFailure(
        `packages[${index}]`,
        'a package must be an npm package name without a version',
        'a name like zustand or @scope/name',
        name,
      )
    }
    if (seen.has(name)) return metaFailure(`packages[${index}]`, `${name} is listed twice`)
    seen.add(name)
  }
  return null
}

function checkEqualityTools(tools: unknown): Failure | null {
  if (!Array.isArray(tools)) {
    return metaFailure('equalityTools', 'equalityTools must be a list of { api, docs }')
  }
  for (const [index, tool] of tools.entries()) {
    const api: unknown =
      typeof tool === 'object' && tool !== null ? Reflect.get(tool, 'api') : undefined
    const docs: unknown =
      typeof tool === 'object' && tool !== null ? Reflect.get(tool, 'docs') : undefined
    if (typeof api !== 'string' || api.length === 0) {
      return metaFailure(
        `equalityTools[${index}].api`,
        'name the library API',
        'a non-empty string',
        api,
      )
    }
    if (!isHttpsUrl(docs)) {
      return metaFailure(
        `equalityTools[${index}].docs`,
        'link the docs of the pinned version',
        'an https URL',
        docs,
      )
    }
  }
  return null
}

export function checkEqualityToolsListed(meta: MetaRecord): Failure | null {
  const { packages, equalityTools } = meta
  const hasPackages = Array.isArray(packages) && packages.length > 0
  if (!hasPackages || (Array.isArray(equalityTools) && equalityTools.length > 0)) return null
  return metaFailure(
    'equalityTools',
    'a library port lists the memoization and equality tools it uses from the library docs',
    '[{ api, docs }] for each tool',
    equalityTools,
  )
}

function checkExceptions(exceptions: unknown): Failure | null {
  if (exceptions === undefined) return null
  const known: readonly unknown[] = technologyExceptions
  if (!Array.isArray(exceptions) || exceptions.some((each) => !known.includes(each))) {
    return metaFailure(
      'exceptions',
      'exceptions must list known exceptions only',
      technologyExceptions.join(', '),
      exceptions,
    )
  }
  if (new Set(exceptions).size !== exceptions.length) {
    return metaFailure('exceptions', 'an exception is listed twice', undefined, exceptions)
  }
  const declared = recomputeExceptions.filter((exception) => exceptions.includes(exception))
  if (declared.length > 1) {
    return metaFailure(
      'exceptions',
      `${declared.join(' and ')} exclude each other: declare the one that describes how the library's docs compute derived values`,
      `one of ${recomputeExceptions.join(', ')}`,
      exceptions,
    )
  }
  return null
}

function checkTimerMovedValues(record: MetaRecord): Failure | null {
  const { timerMovedValues } = record
  const exceptions = Array.isArray(record.exceptions) ? record.exceptions : []
  if (!declaresLibraryTimer(exceptions)) {
    if (timerMovedValues === undefined) return null
    return metaFailure(
      'timerMovedValues',
      `timerMovedValues lists the derived values a library timer moves, so it needs exceptions: ['${libraryTimerException}']`,
      'no timerMovedValues without library-timer',
      timerMovedValues,
    )
  }
  const isKnownList =
    Array.isArray(timerMovedValues) &&
    timerMovedValues.length > 0 &&
    timerMovedValues.every(isDerivedName)
  if (!isKnownList) {
    return metaFailure(
      'timerMovedValues',
      `${libraryTimerException} needs timerMovedValues: the derived values the library timer moves`,
      `a non-empty list of ${derivedNames.join(', ')}`,
      timerMovedValues,
    )
  }
  if (new Set(timerMovedValues).size !== timerMovedValues.length) {
    return metaFailure(
      'timerMovedValues',
      'a derived value is listed twice',
      undefined,
      timerMovedValues,
    )
  }
  return null
}

const timerMovedApprovalsPlace = 'timerMovedApprovals in src/harness/goldenCounts.ts'

function checkTimerMovedApproval(record: MetaRecord, id: string): Failure | null {
  const moved = timerMovedValuesOfMeta(record)
  const approved = approvedTimerMovedValuesOf(id)
  const unapproved = moved.filter((name) => !approved.includes(name))
  if (unapproved.length > 0) {
    return metaFailure(
      'timerMovedValues',
      `the owner has not approved ${listed(unapproved)} for ${id}: listing or extending timerMovedValues needs the owner, who adds the values to ${timerMovedApprovalsPlace}`,
      approved.length === 0 ? `no timerMovedValues for ${id}` : approved.join(', '),
      moved,
    )
  }
  const unlisted = approved.filter((name) => !moved.includes(name))
  if (unlisted.length === 0) return null
  const pronoun = unlisted.length === 1 ? 'it' : 'them'
  return metaFailure(
    'timerMovedValues',
    `${timerMovedApprovalsPlace} approves ${listed(unlisted)} for ${id}, but meta.ts does not list ${pronoun} with exceptions: ['${libraryTimerException}']; list ${pronoun}, or ask the owner to remove the approval`,
    approved.join(', '),
    moved,
  )
}

function wordsOf(text: string) {
  return text.trim().replaceAll(/\s+/g, ' ')
}

function checkVariant(record: MetaRecord, id: string, context: MetaContext): Failure | null {
  const { variantOf, notes } = record
  if (variantOf === undefined) return null
  const source = typeof variantOf === 'string' ? context.catalogMetas.get(variantOf) : undefined
  if (typeof variantOf !== 'string' || variantOf === id || source === undefined) {
    return metaFailure(
      'variantOf',
      'variantOf names another technology of the catalog',
      [...context.catalogMetas.keys()].filter((each) => each !== id).join(', '),
      variantOf,
    )
  }
  const variantNotes = typeof notes === 'string' ? wordsOf(notes) : ''
  if (variantNotes.length === 0) {
    return metaFailure(
      'notes',
      `a variant says in notes what it changes against ${variantOf}`,
      `one paragraph on how this variant differs from ${variantOf}`,
      notes,
    )
  }
  if (typeof source.notes === 'string' && variantNotes === wordsOf(source.notes)) {
    return metaFailure(
      'notes',
      `notes repeat the notes of ${variantOf} word for word`,
      `one paragraph on how this variant differs from ${variantOf}`,
      notes,
    )
  }
  return null
}

function checkPaletteSlot(
  slot: unknown,
  folder: TechnologyFolder,
  context: MetaContext,
): Failure | null {
  if (typeof slot !== 'number' || !Number.isSafeInteger(slot) || !isPaletteSlot(slot)) {
    return metaFailure(
      'paletteSlot',
      'paletteSlot is the slot pnpm new-tech assigned',
      `a whole number from 0 to ${paletteSlots.length - 1}, one slot of src/site/palette/slots.ts`,
      slot,
    )
  }
  if (!folder.isCatalog) return null
  const holder = [...context.catalogMetas].find(
    ([id, meta]) => id !== folder.id && meta.paletteSlot === slot,
  )
  if (holder === undefined) return null
  return metaFailure(
    'paletteSlot',
    `slot ${slot} already belongs to ${holder[0]}`,
    'a slot no other technology uses',
    slot,
  )
}

export const reactApiNames: readonly string[] = [
  'cloneElement',
  'createContext',
  'createElement',
  'createRef',
  'forwardRef',
  'isValidElement',
  'startTransition',
  'useActionState',
  'useCallback',
  'useContext',
  'useDebugValue',
  'useDeferredValue',
  'useEffect',
  'useEffectEvent',
  'useId',
  'useImperativeHandle',
  'useInsertionEffect',
  'useLayoutEffect',
  'useMemo',
  'useOptimistic',
  'useReducer',
  'useRef',
  'useState',
  'useSyncExternalStore',
  'useTransition',
]

const forbiddenGlobalNames = ['globalThis', 'window', 'document', 'console', 'Date', 'Intl']

export const builtInApiNames: ReadonlySet<string> = new Set([
  ...allowedGlobals,
  ...[...forbiddenApis.keys()].filter((name) => !name.startsWith('.')),
  ...forbiddenGlobalNames,
  'React',
  ...reactApiNames,
])

const pathCharacters = /[/@-]/
const dottedNamePattern = /^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)+$/
const camelCaseNamePattern = /^[a-z][\w$]*[A-Z][\w$]*$/
const fileNamePattern = /\.(?:[cm]?[jt]sx?|mdx?|json|css|html)$/i

function isAbbreviation(dotted: string) {
  return dotted.split('.').every((part) => part.length === 1)
}

export function codeNamesOf(text: string): string[] {
  const names = (text.match(/[\w$@/.-]+/g) ?? [])
    .filter((word) => !pathCharacters.test(word))
    .map((word) => word.replaceAll(/^\.+|\.+$/g, ''))
    .filter((word) => !fileNamePattern.test(word))
    .filter(
      (word) =>
        (dottedNamePattern.test(word) && !isAbbreviation(word)) || camelCaseNamePattern.test(word),
    )
  return [...new Set(names)]
}

export type NotesNameSources = {
  names: ReadonlySet<string>
  members: ReadonlySet<string>
  packages: readonly string[]
  apiOf: (packageName: string) => {
    exports: ReadonlySet<string>
    members: ReadonlySet<string>
  }
}

type UnknownPart = { kind: 'name' | 'member'; part: string }

function listed(names: readonly string[]) {
  return names.length <= 1
    ? names.join('')
    : `${names.slice(0, -1).join(', ')} and ${names.at(-1) ?? ''}`
}

function unknownPartOf(name: string, sources: NotesNameSources): UnknownPart | null {
  const [head = '', ...members] = name.split('.')
  if (builtInApiNames.has(head)) return null
  const apis = sources.packages.map((packageName) => sources.apiOf(packageName))
  const isExported = (part: string) => apis.some(({ exports }) => exports.has(part))
  const isDeclared = (part: string) => apis.some((api) => api.members.has(part))
  const isKnownHead = sources.names.has(head) || isExported(head)
  if (members.length === 0) {
    return isKnownHead || isDeclared(head) ? null : { kind: 'name', part: head }
  }
  if (!isKnownHead) {
    const isInstanceMember = (member: string) => sources.members.has(member) && isDeclared(member)
    return members.every(isInstanceMember) ? null : { kind: 'name', part: head }
  }
  const unknownMember = members.find(
    (member) =>
      !sources.members.has(member) &&
      !sources.names.has(member) &&
      !isDeclared(member) &&
      !isExported(member),
  )
  return unknownMember === undefined ? null : { kind: 'member', part: unknownMember }
}

function unknownPartsClause(
  parts: readonly string[],
  read: string,
  declare: string,
  packages: readonly string[],
) {
  const declarations =
    packages.length === 0
      ? 'meta.packages lists no package'
      : `the type declarations of ${listed(packages)} do not ${declare} ${parts.length === 1 ? 'it' : 'them'}`
  return `no source of the folder ${read} ${listed(parts)} and ${declarations}`
}

export function checkNotesNames(meta: MetaRecord, sources: NotesNameSources): Failure | null {
  const { notes } = meta
  if (typeof notes !== 'string') return null
  const found = codeNamesOf(notes).flatMap((name) => {
    const part = unknownPartOf(name, sources)
    return part === null ? [] : [{ name, ...part }]
  })
  if (found.length === 0) return null
  const partsOf = (kind: UnknownPart['kind']) => [
    ...new Set(found.filter((each) => each.kind === kind).map(({ part }) => part)),
  ]
  const names = partsOf('name')
  const members = partsOf('member').map((member) => `.${member}`)
  const clauses = [
    ...(names.length === 0 ? [] : [unknownPartsClause(names, 'uses', 'export', sources.packages)]),
    ...(members.length === 0
      ? []
      : [unknownPartsClause(members, 'reads', 'declare', sources.packages)]),
  ]
  const unknown = found.map(({ name }) => name)
  return metaFailure(
    'notes',
    `notes name ${listed(unknown)}, but ${clauses.join(', and ')}; name the API the code calls, as the pinned version exports it, or describe it in words`,
    'names the sources of the folder use, the packages in meta.packages export or declare, or React and the platform define; in owner.member, a member the code reads or the packages declare, and one both know when neither knows the owner',
    unknown,
  )
}

export function checkMeta(
  meta: unknown,
  folder: TechnologyFolder,
  context: MetaContext,
): Failure | null {
  if (typeof meta !== 'object' || meta === null || Array.isArray(meta)) {
    return metaFailure('default export', 'meta.ts must export defineTechnology({ ... }) by default')
  }
  const record = meta as MetaRecord
  const unknownKey = Object.keys(record).find((key) => !metaKeys.has(key))
  if (unknownKey !== undefined) {
    return metaFailure(unknownKey, `${unknownKey} is not a meta field`, [...metaKeys].join(', '))
  }
  const { id, label, homepage, notes } = record
  if (id !== folder.id || !technologyIdPattern.test(folder.id)) {
    return metaFailure(
      'id',
      'id must equal the folder name, in lowercase words joined by hyphens',
      JSON.stringify(folder.id),
      id,
    )
  }
  if (typeof label !== 'string' || label.trim().length === 0) {
    return metaFailure('label', 'label is the display name', 'a non-empty string', label)
  }
  if (homepage !== undefined && !isHttpsUrl(homepage)) {
    return metaFailure('homepage', 'homepage must be an https URL', 'an https URL', homepage)
  }
  if (notes !== undefined && typeof notes !== 'string') {
    return metaFailure('notes', 'notes must be a string', 'a string', notes)
  }
  if (typeof notes === 'string' && notes.includes(fillInMarker)) {
    return metaFailure(
      'notes',
      `notes still holds the ${fillInMarker} prompt`,
      'one paragraph on how this technology lays out state and computes derived values',
      notes,
    )
  }
  return (
    checkPackages(record.packages) ??
    checkEqualityTools(record.equalityTools) ??
    checkExceptions(record.exceptions) ??
    checkTimerMovedValues(record) ??
    checkTimerMovedApproval(record, folder.id) ??
    checkVariant(record, folder.id, context) ??
    checkPaletteSlot(record.paletteSlot, folder, context)
  )
}
