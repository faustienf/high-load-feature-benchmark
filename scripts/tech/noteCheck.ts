import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { defaultScenario } from '../../src/core/scenario.ts'
import { derivedNames } from '../../src/core/types.ts'
import type { DerivedName } from '../../src/core/types.ts'
import { goldenRowsFor, goldenRunAt } from '../../src/harness/goldenCounts.ts'
import type { GoldenCounts } from '../../src/harness/goldenCounts.ts'
import { describeCell, isSameCell } from '../../src/harness/pinnedCounts.ts'
import type { PinnedCounts } from '../../src/harness/pinnedCounts.ts'
import type { Failure } from './errorCodes.ts'
import type { MetaRecord } from './loadMetas.ts'
import {
  declaresLibraryTimerMeta,
  exceptionsOfMeta,
  isHeldToReference,
  packagesOfMeta,
  timerMovedValuesOfMeta,
} from './loadMetas.ts'
import { noteFile } from './technologyFolder.ts'
import type { TechnologyFolder } from './technologyFolder.ts'

export const fillInMarker = '[fill in]'
export const profileHeading = '## Expected recompute profile at 400 users, scale 1'
export const totalLabel = 'Total'
export const libraryTimerHeading = '## Library timer'

const gateCell = { users: defaultScenario.userCount, scale: defaultScenario.scale }
const gapHeading = /^#{1,6} .*\bgaps?\b/i
const timerDelay = /\b\d[\d,.]*\s?(?:ms|milliseconds?|s|seconds?)\b/
const inlineCode = /`([^`]+)`/g
const groupedNumber = /^\s*(\d{1,3}(?:[,   ]\d{3})+|\d+)(?!\d)/

export type NoteContext = {
  technology: string
  meta: MetaRecord
  pinned: PinnedCounts | null
  pinnedSource?: string
  golden: GoldenCounts
  versions: Readonly<Record<string, string>>
}

type ProfileLine = { label: string; line: number; text: string; count: number | null }

type ProfileSource = { counts: Record<string, number>; source: string }

function noteFailure(where: string, message: string, expected?: string, actual?: string): Failure {
  return { code: 'E-NOTE', where: `${noteFile}${where}`, message, expected, actual }
}

function grouped(value: number) {
  return value.toLocaleString('en-US')
}

export function readCount(text: string): number | null {
  const equals = text.lastIndexOf('=')
  if (equals === -1) return null
  const match = groupedNumber.exec(text.slice(equals + 1))
  return match?.[1] === undefined ? null : Number(match[1].replaceAll(/\D/g, ''))
}

type Subtotal = { value: number } | { problem: string }

type Evaluation = { value: number; operands: number } | { problem: string }

const arithmeticToken =
  /(?<!\p{L})(?:\d{1,3}(?:,\d{3})+(?!\d)|\d+)|[×+−()]|(?<!\p{L})[x-](?!\p{L})/gu
const proseInParentheses = /\([^()\d]*\)/g
const unreadSpans = [/`[^`]*`/g, /\]\([^)]*\)/g, /<https?:[^>]*>/g, /https?:\/\/\S+/g]

function withoutProseInParentheses(text: string): string {
  const stripped = text.replaceAll(proseInParentheses, ' ')
  return stripped === text ? text : withoutProseInParentheses(stripped)
}

export function arithmeticTokens(text: string): string[] {
  const read = unreadSpans.reduce((each, span) => each.replaceAll(span, ' '), text)
  return [...withoutProseInParentheses(read).matchAll(arithmeticToken)].map(([token]) =>
    token.replaceAll(',', ''),
  )
}

function isNumberToken(token: string | undefined) {
  return token !== undefined && /^\d+$/.test(token)
}

export function evaluateArithmetic(tokens: readonly string[]): Evaluation {
  let index = 0
  const problem = (message: string) => ({ problem: message })

  function operand(): Subtotal {
    const token = tokens[index]
    if (isNumberToken(token)) {
      index += 1
      return { value: Number(token) }
    }
    if (token === '(') {
      index += 1
      const inner = sum()
      if ('problem' in inner) return inner
      if (tokens[index] !== ')') return problem('a parenthesis is not closed')
      index += 1
      return inner
    }
    return problem(
      token === undefined
        ? 'an operator has no number after it'
        : `${token} stands where a number belongs`,
    )
  }

  function product(): Subtotal {
    let left = operand()
    while ('value' in left && (tokens[index] === '×' || tokens[index] === 'x')) {
      index += 1
      const right = operand()
      left = 'problem' in right ? right : { value: left.value * right.value }
    }
    return left
  }

  function sum(): Subtotal {
    let left = product()
    while ('value' in left && ['+', '-', '−'].includes(tokens[index] ?? '')) {
      const isMinus = tokens[index] !== '+'
      index += 1
      const right = product()
      if ('problem' in right) return right
      left = { value: isMinus ? left.value - right.value : left.value + right.value }
    }
    return left
  }

  if (!tokens.some(isNumberToken)) return problem('it has no numbers')
  const result = sum()
  if ('problem' in result) return result
  if (index === tokens.length) {
    return { value: result.value, operands: tokens.filter(isNumberToken).length }
  }
  const extra = tokens[index]
  return problem(
    extra === ')'
      ? 'a closing parenthesis has no opening one'
      : `an operator is missing before ${extra ?? 'the end'}`,
  )
}

export function arithmeticOf(text: string): Evaluation[] {
  const body = text.slice(text.indexOf(':') + 1)
  const segments = body.split('=').slice(0, -1)
  const tokensBySegment = segments.map(arithmeticTokens).filter((tokens) => tokens.length > 0)
  if (tokensBySegment.length === 0) return [{ problem: 'it has no arithmetic left of "="' }]
  return tokensBySegment.map(evaluateArithmetic)
}

function labelOf(item: string): string | null {
  const value = /^- `(\w+)`:/.exec(item)?.[1]
  if (value !== undefined) return value
  return item.startsWith(`- ${totalLabel}:`) ? totalLabel : null
}

type ProfileItem = { line: number; text: string }

function profileItems(lines: readonly string[], start: number): ProfileItem[] {
  const items: ProfileItem[] = []
  let isInItem = false
  for (const [offset, line] of lines.slice(start + 1).entries()) {
    if (line.startsWith('## ')) break
    const last = items.at(-1)
    if (line.startsWith('- ')) {
      items.push({ line: start + offset + 2, text: line })
      isInItem = true
    } else if (isInItem && last !== undefined && line.startsWith('  ')) {
      last.text = `${last.text} ${line.trim()}`
    } else {
      isInItem = false
    }
  }
  return items
}

export function profileLines(lines: readonly string[]): ProfileLine[] | null {
  const start = lines.indexOf(profileHeading)
  if (start === -1) return null
  return profileItems(lines, start).flatMap(({ line, text }) => {
    const label = labelOf(text)
    return label === null ? [] : [{ label, line, text, count: readCount(text) }]
  })
}

function countsAt(counts: {
  recomputes: Record<DerivedName, { actual: number; reference: number }>
  totals: { recomputes: number }
}): Record<string, number> {
  return {
    ...Object.fromEntries(derivedNames.map((name) => [name, counts.recomputes[name].actual])),
    [totalLabel]: counts.totals.recomputes,
  }
}

function eventTotalsAt(golden: GoldenCounts): number[] {
  const run = golden.runs.find((each) => isSameCell(each, gateCell))
  return run === undefined ? [] : [run.counts.deliveredBoardEvents, run.counts.delivered]
}

function restatableCounts(label: string, golden: GoldenCounts): ReadonlySet<number> {
  if (label === totalLabel) return new Set()
  const reference = referenceCountsAt(golden)?.[label]
  return new Set([...eventTotalsAt(golden), ...(reference === undefined ? [] : [reference])])
}

function referenceCountsAt(golden: GoldenCounts): Record<string, number> | null {
  const run = golden.runs.find((each) => isSameCell(each, gateCell))
  if (run === undefined) return null
  const counts = Object.fromEntries(
    derivedNames.map((name) => [name, run.counts.recomputes[name].reference]),
  )
  const total = derivedNames.reduce((sum, name) => sum + run.counts.recomputes[name].reference, 0)
  return { ...counts, [totalLabel]: total }
}

function goldenProfile(context: NoteContext): ProfileSource | null {
  const [row] = goldenRowsFor(context.technology, context.golden)
  const run = row === undefined ? undefined : goldenRunAt(row, gateCell, context.golden)
  return run === undefined
    ? null
    : { counts: countsAt(run.counts), source: `the golden ${row} row has` }
}

export function expectedProfile(context: NoteContext): ProfileSource | null {
  const cell = context.pinned?.cells.find((each) => isSameCell(each, gateCell))
  if (cell !== undefined) {
    return { counts: countsAt(cell.counts), source: context.pinnedSource ?? 'counts.json pins' }
  }
  const golden = goldenProfile(context)
  if (golden !== null) return golden
  if (!isHeldToReference(context.meta)) return null
  const reference = referenceCountsAt(context.golden)
  return reference === null ? null : { counts: reference, source: 'the reference recomputes' }
}

function expectedPackagesLine(packages: readonly string[], versions: NoteContext['versions']) {
  if (packages.length === 0) return 'Packages: none.'
  return `Packages: ${packages.map((name) => `\`${name}@${versions[name] ?? '?'}\``).join(', ')}.`
}

function packagesFailure(lines: readonly string[], context: NoteContext): Failure | null {
  const packages = packagesOfMeta(context.meta)
  const expected = expectedPackagesLine(packages, context.versions)
  const index = lines.findIndex((line) => line.startsWith('Packages:'))
  const line = lines[index]
  if (line === undefined) {
    return noteFailure('', 'the note does not name the pinned packages', expected)
  }
  const isPinned =
    packages.length === 0
      ? /^Packages: none\b/.test(line)
      : packages.every((name) => line.includes(`\`${name}@${context.versions[name]}\``))
  if (isPinned) return null
  return noteFailure(
    `:${index + 1}`,
    'the Packages line does not name the versions package.json pins',
    expected,
    line,
  )
}

function markersFailure(lines: readonly string[]): Failure | null {
  const markerLines = lines.flatMap((line, index) =>
    line.includes(fillInMarker) ? [index + 1] : [],
  )
  if (markerLines.length === 0) return null
  return noteFailure(
    `:${markerLines[0]}`,
    `${markerLines.length} ${markerLines.length === 1 ? 'line still has' : 'lines still have'} a ${fillInMarker} marker`,
    `no ${fillInMarker} markers`,
    `lines ${markerLines.join(', ')}`,
  )
}

function tableFailure(lines: readonly string[]): Failure | null {
  for (const name of derivedNames) {
    const rows = lines.filter((line) => line.startsWith(`| \`${name}\``))
    if (rows.some((row) => /https:\/\/\S+/.test(row))) continue
    return noteFailure(
      '',
      `the table has no row for ${name} with a docs link`,
      `| \`${name}\` | computed with | kept stable by | a docs link for the pinned version |`,
    )
  }
  return null
}

function exceptionsFailure(text: string, meta: MetaRecord): Failure | null {
  const missing = exceptionsOfMeta(meta).find((exception) => !text.includes(exception))
  if (missing === undefined) return null
  return noteFailure(
    '',
    `meta.ts declares ${missing}, but the note does not explain it`,
    `a sentence on ${missing}`,
  )
}

function gapSectionFailure(lines: readonly string[], pinned: PinnedCounts | null): Failure | null {
  if (pinned === null) return null
  const index = lines.findIndex((line) => gapHeading.test(line))
  const heading = lines[index]
  if (heading === undefined) return null
  return noteFailure(
    `:${index + 1}`,
    `the note still reports a gap in "${heading}", but the count gate passes and counts.json pins the counts`,
    'no gap section once the counts are pinned: delete it, or explain the idiom in the other sections',
    heading,
  )
}

function sectionBody(lines: readonly string[], start: number): string {
  const rest = lines.slice(start + 1)
  const end = rest.findIndex((line) => line.startsWith('## '))
  return (end === -1 ? rest : rest.slice(0, end)).join('\n')
}

function timerSectionGaps(body: string, packages: readonly string[]): string[] {
  const values: readonly string[] = derivedNames
  const codes = [...body.matchAll(inlineCode)].map(([, code]) => code ?? '')
  const isPackageCode = (code: string) =>
    packages.some((name) => code === name || code.startsWith(`${name}@`))
  const timerCodes = codes.filter((code) => !isPackageCode(code) && !values.includes(code))
  return [
    packages.length > 0 && !packages.some((name) => body.includes(name)) ? 'the package' : null,
    timerCodes.length === 0 ? 'the timer as inline code (its export or source location)' : null,
    timerDelay.test(body) ? null : 'its delay (such as 1000 ms or 1 s)',
  ].filter((gap) => gap !== null)
}

function namedDerivedValues(body: string): DerivedName[] {
  const codes = [...body.matchAll(inlineCode)].map(([, code]) => code ?? '')
  return derivedNames.filter((name) => codes.includes(name))
}

function libraryTimerFailure(lines: readonly string[], meta: MetaRecord): Failure | null {
  if (!declaresLibraryTimerMeta(meta)) return null
  const start = lines.indexOf(libraryTimerHeading)
  const moved = timerMovedValuesOfMeta(meta)
  const expected = `${libraryTimerHeading}: the package, the timer as its export or source location, its delay and, as inline code, the derived values timerMovedValues lists (${moved.join(', ')})`
  if (start === -1) {
    return noteFailure(
      '',
      `meta.ts declares library-timer, but the note has no "${libraryTimerHeading}" section`,
      expected,
    )
  }
  const body = sectionBody(lines, start)
  const gaps = timerSectionGaps(body, packagesOfMeta(meta))
  if (gaps.length > 0) {
    return noteFailure(
      `:${start + 1}`,
      `the ${libraryTimerHeading} section does not name ${gaps.join(', ')}`,
      expected,
    )
  }
  const named = namedDerivedValues(body)
  const isSameList = named.length === moved.length && named.every((name) => moved.includes(name))
  if (isSameList) return null
  return noteFailure(
    `:${start + 1}`,
    `the ${libraryTimerHeading} section names other derived values than timerMovedValues in meta.ts`,
    moved.join(', ') || 'none',
    named.join(', ') || 'none',
  )
}

function arithmeticFailure(
  line: ProfileLine,
  count: number,
  restatable: ReadonlySet<number>,
): Failure | null {
  for (const evaluation of arithmeticOf(line.text)) {
    if ('problem' in evaluation) {
      return noteFailure(
        `:${line.line}`,
        `the arithmetic for ${line.label} does not compute: ${evaluation.problem}`,
        `numbers joined by x, ×, +, -, − and parentheses, then = ${grouped(count)}`,
        line.text,
      )
    }
    if (evaluation.value !== count) {
      return noteFailure(
        `:${line.line}`,
        `the arithmetic for ${line.label} computes ${grouped(evaluation.value)}, not the count after its last "="`,
        grouped(count),
        grouped(evaluation.value),
      )
    }
    if (evaluation.operands > 1 || restatable.has(evaluation.value)) continue
    return noteFailure(
      `:${line.line}`,
      `the arithmetic for ${line.label} restates its count instead of working it out from the event counts`,
      `event counts joined by x, ×, +, -, − and parentheses, then = ${grouped(count)}`,
      line.text,
    )
  }
  return null
}

function profileShapeFailure(items: readonly ProfileItem[]): Failure | null {
  const seen = new Set<string>()
  const values: readonly string[] = derivedNames
  for (const { line, text } of items) {
    const label = labelOf(text)
    if (label === null) {
      return noteFailure(
        `:${line}`,
        'a profile line names no derived value',
        `- \`<value>\`: <arithmetic> = <count>, or - ${totalLabel}: <sum of the lines> = <count>`,
        text,
      )
    }
    if (label !== totalLabel && !values.includes(label)) {
      return noteFailure(
        `:${line}`,
        `the profile has a line for ${label}, which is not a derived value`,
        derivedNames.join(', '),
        label,
      )
    }
    if (seen.has(label)) {
      return noteFailure(
        `:${line}`,
        `the profile has a second line for ${label}`,
        'one line per derived value and one total',
        text,
      )
    }
    seen.add(label)
  }
  return null
}

function timerMovedLabels(meta: MetaRecord): ReadonlySet<string> {
  const moved = timerMovedValuesOfMeta(meta)
  return new Set(moved.length === 0 ? [] : [...moved, totalLabel])
}

function profileFailure(lines: readonly string[], context: NoteContext): Failure | null {
  const found = profileLines(lines)
  if (found === null) {
    return noteFailure('', `the note has no "${profileHeading}" section`, profileHeading)
  }
  const expected = expectedProfile(context)
  const timerMoved = timerMovedLabels(context.meta)
  const timerMovedExpected = timerMoved.size === 0 ? null : goldenProfile(context)
  const sum = derivedNames.reduce(
    (total, name) => total + (found.find(({ label }) => label === name)?.count ?? 0),
    0,
  )
  for (const label of [...derivedNames, totalLabel]) {
    const line = found.find((each) => each.label === label)
    const form = label === totalLabel ? `- ${totalLabel}:` : `- \`${label}\`:`
    if (line === undefined || line.count === null) {
      return noteFailure(
        line === undefined ? '' : `:${line.line}`,
        `the profile has no line for ${label} that ends in "= <count>"`,
        `${form} <arithmetic> = <count>`,
      )
    }
    const arithmetic = arithmeticFailure(line, line.count, restatableCounts(label, context.golden))
    if (arithmetic !== null) return arithmetic
    if (label === totalLabel && line.count !== sum) {
      return noteFailure(
        `:${line.line}`,
        'the total is not the sum of the value lines',
        grouped(sum),
        grouped(line.count),
      )
    }
    const profile = timerMoved.has(label) ? timerMovedExpected : expected
    const want = profile?.counts[label]
    if (want === undefined || line.count === want) continue
    return noteFailure(
      `:${line.line}`,
      `the arithmetic for ${label} does not end in the count ${profile?.source ?? ''} at ${describeCell(gateCell)}`,
      grouped(want),
      grouped(line.count),
    )
  }
  return profileShapeFailure(profileItems(lines, lines.indexOf(profileHeading)))
}

export function checkNote(folder: TechnologyFolder, context: NoteContext): Failure | null {
  const file = join(folder.dir, noteFile)
  if (!existsSync(file)) {
    return noteFailure('', `${noteFile} is missing`, 'the note pnpm new-tech writes, filled in')
  }
  const text = readFileSync(file, 'utf8')
  const lines = text.split('\n')
  return (
    markersFailure(lines) ??
    packagesFailure(lines, context) ??
    tableFailure(lines) ??
    exceptionsFailure(text, context.meta) ??
    gapSectionFailure(lines, context.pinned) ??
    libraryTimerFailure(lines, context.meta) ??
    profileFailure(lines, context)
  )
}
