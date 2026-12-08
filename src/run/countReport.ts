import { expectCommits } from '../core/expectedCommits.ts'
import { componentKinds, derivedNames } from '../core/types.ts'
import type { ComponentKind, DerivedName, Scenario, Schedule } from '../core/types.ts'
import type { BuildMode } from '../harness/environment.ts'
import { hasGoldenRow } from '../harness/goldenCounts.ts'
import { pinnedCellFor } from '../harness/pinnedCounts.ts'
import type { PinnedCell, PinnedCounts } from '../harness/pinnedCounts.ts'
import type { HarnessSummary, RunPacing } from '../harness/runner/createRunner.ts'
import type { RecomputeException } from '../kit/contractNames.ts'

export type CountPair = { actual: number; expected: number }

export type KindCounts = {
  kind: ComponentKind
  renders: CountPair
  mounts: CountPair
  wastedRenders: number
}

export type RecomputeCounts = { name: DerivedName; actual: number; expected: number | null }

export type NotPinnedReason = 'no-counts-file' | 'not-a-pinned-cell' | 'pinned-at-realtime'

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

export type CountedSummary = Pick<
  HarnessSummary,
  'delivery' | 'renders' | 'recomputes' | 'sideEffects' | 'totals' | 'unattributedCommits'
>

const referenceCheck: RecomputeCheck = { kind: 'reference' }

export type RecomputeCheckInput = {
  isHeldToReference: boolean
  isCountedAtRealtimeOnly: boolean
  pinned: PinnedCounts | null
  scenario: Scenario
  pacing: RunPacing
  buildMode: BuildMode
  delivery: CountedSummary['delivery']
}

function notPinnedReason(input: RecomputeCheckInput, isPinnedPace: boolean): NotPinnedReason {
  if (input.pinned === null) return 'no-counts-file'
  return isPinnedPace ? 'not-a-pinned-cell' : 'pinned-at-realtime'
}

export function chooseRecomputeCheck(input: RecomputeCheckInput): RecomputeCheck {
  const { delivered, scheduled } = input.delivery
  const isPinnedPace = !input.isCountedAtRealtimeOnly || input.pacing === 'realtime'
  const isPinnable = input.buildMode === 'production' && delivered === scheduled && isPinnedPace
  const cell =
    input.pinned !== null && isPinnable ? pinnedCellFor(input.pinned, input.scenario) : undefined
  if (cell !== undefined) return { kind: 'pinned', cell }
  if (input.isHeldToReference) return referenceCheck
  return { kind: 'not-pinned', reason: notPinnedReason(input, isPinnedPace) }
}

function expectedRecomputes(
  check: RecomputeCheck,
  name: DerivedName,
  reference: number,
): number | null {
  if (check.kind === 'pinned') return check.cell.counts.recomputes[name].actual
  return check.kind === 'reference' ? reference : null
}

export function buildCountReport(
  summary: CountedSummary,
  schedule: Schedule,
  scale: number,
  check: RecomputeCheck = referenceCheck,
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
  const recomputes = derivedNames.map((name): RecomputeCounts => {
    const { actual, reference } = summary.recomputes[name]
    return { name, actual, expected: expectedRecomputes(check, name, reference) }
  })
  const sideEffects = {
    actual: summary.sideEffects.actual,
    expected: summary.sideEffects.reference,
  }
  const isMatch =
    kinds.every((each) => pairMatches(each.renders) && pairMatches(each.mounts)) &&
    recomputes.every(pairMatches) &&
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
  'pinned-at-realtime': () =>
    'The library also runs a timer the store cannot hook (library-timer), so its counts are pinned at realtime pacing only, and this drain run is not checked against them.',
}

export function exceptionNote(
  check: RecomputeCheck,
  technology: string,
  exception: RecomputeException | null,
) {
  if (exception === null) return null
  const cause = ` This library ${exceptionCauses[exception]} (${exception}), so its recomputes may exceed the reference and can only be checked against its pinned counts.`
  if (check.kind === 'pinned') {
    const pinned = `${cause} pnpm verify:tech pinned them from its own Chrome run`
    return hasGoldenRow(technology)
      ? `${pinned}, equal to the golden ${technology} row of test/golden/counts.json.`
      : `${pinned}: test/golden/counts.json has no row for ${technology}, so they are self-certified and need human review against src/technologies/${technology}/derived-values.md.`
  }
  if (check.kind !== 'not-pinned') return cause
  return `${cause} ${notPinnedWhere[check.reason](technology)}`
}
