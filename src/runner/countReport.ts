import { expectCommits } from '../core/expectedCommits.ts'
import { componentKinds, derivedNames } from '../core/types.ts'
import type { ComponentKind, DerivedName, Scenario, Schedule } from '../core/types.ts'
import type { BuildMode } from '../harness/environment.ts'
import { hasGoldenRow } from '../harness/goldenCounts.ts'
import { pinnedCellFor } from '../harness/pinnedCounts.ts'
import type { PinnedCell, PinnedCounts } from '../harness/pinnedCounts.ts'
import type { HarnessSummary } from '../harness/runner/createRunner.ts'
import type { RecomputeException } from '../kit/contractNames.ts'

export type CountPair = { actual: number; expected: number }

export type KindCounts = {
  kind: ComponentKind
  renders: CountPair
  mounts: CountPair
  wastedRenders: number
}

export type RecomputeCounts = {
  name: DerivedName
  actual: number
  expected: number | null
  isLowerBound: boolean
}

export type NotPinnedReason = 'no-counts-file' | 'not-a-pinned-cell'

export type RecomputeCheck =
  | { kind: 'reference' }
  | { kind: 'pinned'; cell: PinnedCell }
  | { kind: 'not-pinned'; reason: NotPinnedReason }

export type CountStatus = 'pass' | 'fail' | 'not-pinned'

export type CountReport = {
  delivered: number
  kinds: readonly KindCounts[]
  recomputes: readonly RecomputeCounts[]
  sideEffects: CountPair
  wastedRenders: number
  unattributedCommits: number
  status: CountStatus
}

export function pairMatches({ actual, expected }: { actual: number; expected: number | null }) {
  return expected === null || actual === expected
}

export function recomputeMatches({ actual, expected, isLowerBound }: RecomputeCounts) {
  if (expected === null) return true
  return isLowerBound ? actual >= expected : actual === expected
}

export type CountedSummary = Pick<
  HarnessSummary,
  'delivery' | 'renders' | 'recomputes' | 'sideEffects' | 'totals' | 'unattributedCommits'
>

const referenceCheck: RecomputeCheck = { kind: 'reference' }

export type RecomputeCheckInput = {
  isHeldToReference: boolean
  pinned: PinnedCounts | null
  scenario: Scenario
  buildMode: BuildMode
  delivery: CountedSummary['delivery']
}

export function chooseRecomputeCheck(input: RecomputeCheckInput): RecomputeCheck {
  const { delivered, scheduled } = input.delivery
  const isPinnable = input.buildMode === 'production' && delivered === scheduled
  const cell =
    input.pinned !== null && isPinnable ? pinnedCellFor(input.pinned, input.scenario) : undefined
  if (cell !== undefined) return { kind: 'pinned', cell }
  if (input.isHeldToReference) return referenceCheck
  return {
    kind: 'not-pinned',
    reason: input.pinned === null ? 'no-counts-file' : 'not-a-pinned-cell',
  }
}

function recomputeRowOf(
  check: RecomputeCheck,
  name: DerivedName,
  { actual, reference }: CountedSummary['recomputes'][DerivedName],
  isMovedByTimer: boolean,
): RecomputeCounts {
  if (check.kind === 'not-pinned') return { name, actual, expected: null, isLowerBound: false }
  if (isMovedByTimer) return { name, actual, expected: reference, isLowerBound: true }
  const expected = check.kind === 'pinned' ? check.cell.counts.recomputes[name].actual : reference
  return { name, actual, expected, isLowerBound: false }
}

export function buildCountReport(
  summary: CountedSummary,
  schedule: Schedule,
  scale: number,
  check: RecomputeCheck,
  timerMovedValues: readonly DerivedName[],
): CountReport {
  const { delivered } = summary.delivery
  const expected = expectCommits(schedule, scale, delivered)
  const kinds = componentKinds.map((kind): KindCounts => {
    const measured = summary.renders[kind]
    return {
      kind,
      renders: { actual: measured.renders, expected: expected[kind].renders },
      mounts: { actual: measured.mounts, expected: expected[kind].mounts },
      wastedRenders: measured.wastedRenders,
    }
  })
  const recomputes = derivedNames.map((name) =>
    recomputeRowOf(check, name, summary.recomputes[name], timerMovedValues.includes(name)),
  )
  const sideEffects = {
    actual: summary.sideEffects.actual,
    expected: summary.sideEffects.reference,
  }
  const isMatch =
    kinds.every((each) => pairMatches(each.renders) && pairMatches(each.mounts)) &&
    recomputes.every(recomputeMatches) &&
    pairMatches(sideEffects) &&
    summary.totals.wastedRenders === 0 &&
    summary.unattributedCommits === 0
  const status: CountStatus = !isMatch
    ? 'fail'
    : check.kind === 'not-pinned'
      ? 'not-pinned'
      : 'pass'
  return {
    delivered,
    kinds,
    recomputes,
    sideEffects,
    wastedRenders: summary.totals.wastedRenders,
    unattributedCommits: summary.unattributedCommits,
    status,
  }
}

const exceptionCauses: Readonly<Record<RecomputeException, string>> = {
  'no-input-memo': 'computes its derived values without memoizing them on their inputs',
  'fixed-inputs': 'memoizes its derived values on a fixed list of inputs',
}

const notPinnedWhere: Readonly<Record<NotPinnedReason, (technology: string) => string>> = {
  'no-counts-file': (technology) =>
    `There is no src/technologies/${technology}/counts.json yet; pnpm verify:tech ${technology} writes it.`,
  'not-a-pinned-cell': () =>
    'Its counts are pinned only for the counted cells of the default scenario in a production build with every event delivered, and this run is not one of them.',
}

function exceptTimerMoved(timerMovedValues: readonly DerivedName[]) {
  return timerMovedValues.length === 0 ? '' : ` except ${timerMovedValues.join(', ')}`
}

export function exceptionNote(
  check: RecomputeCheck,
  technology: string,
  exception: RecomputeException | null,
  timerMovedValues: readonly DerivedName[],
) {
  if (exception === null) return null
  const cause = ` This library ${exceptionCauses[exception]} (${exception}), so its recomputes may exceed their reference counts and can only be checked against its pinned counts.`
  if (check.kind === 'pinned') {
    const pinned = `${cause} pnpm verify:tech pinned them from its own Chrome run`
    return hasGoldenRow(technology)
      ? `${pinned}, equal to the golden ${technology} row of test/golden/counts.json${exceptTimerMoved(timerMovedValues)}.`
      : `${pinned}: test/golden/counts.json has no row for ${technology}, so they are self-certified and need human review against src/technologies/${technology}/derived-values.md.`
  }
  if (check.kind !== 'not-pinned') return cause
  return `${cause} ${notPinnedWhere[check.reason](technology)}`
}

export function timerMovedNote(check: RecomputeCheck, timerMovedValues: readonly DerivedName[]) {
  if (timerMovedValues.length === 0 || check.kind === 'not-pinned') return null
  return ` The recomputes of ${timerMovedValues.join(', ')} depend on a library timer the store cannot hook (library-timer) and vary with the machine, so they are checked only to be at least their reference counts.`
}
