import type { PassScenario } from '../../../results/passTypes.ts'
import type { ExtraBreakdown, GuardCalls } from '../../data/recomputeNotes.ts'
import {
  extraBreakdowns,
  guardCallsOf,
  isWorkedOutRun,
  narrowedSelectEstimates,
  workedOutRun,
} from '../../data/recomputeNotes.ts'
import { ranEarlierPorts } from '../../data/legacyPass.ts'
import { fixedNumber, isJustBelowWhole } from '../../format/alignedFormat.ts'
import { countText } from '../../format/numberText.ts'
import type { ScaleRun } from '../blocks/scaleDetails.ts'
import { isLostRun, summariesOf } from '../blocks/scaleDetails.ts'
import { derivedLabels, namedScalesText, wordJoiner } from '../blocks/blockText.ts'

type ScaleGuard = {
  scale: number
  guard: GuardCalls
}

function guardsOf(technology: string, runs: readonly ScaleRun[]): ScaleGuard[] {
  return summariesOf(runs).flatMap(({ scale, summary }) => {
    const guard = guardCallsOf(technology, summary)
    return guard === null ? [] : [{ scale, guard }]
  })
}

function isSameGuard(first: GuardCalls, second: GuardCalls) {
  return first.closedLeaderboard === second.closedLeaderboard && first.extra === second.extra
}

const percent = 100

function shareRangeText(guards: readonly ScaleGuard[]) {
  const shares = guards.map(({ guard }) => (guard.closedLeaderboard / guard.extra) * percent)
  const digits = shares.some(isJustBelowWhole) ? 1 : 0
  const shareText = (share: number) =>
    fixedNumber(
      isJustBelowWhole(share) ? Math.floor(share * 10 ** digits) / 10 ** digits : share,
      digits,
    )
  const lowText = shareText(Math.min(...shares))
  const highText = shareText(Math.max(...shares))
  return lowText === highText ? `${lowText}%` : `${lowText}–${wordJoiner}${highText}%`
}

function guardText(guards: readonly ScaleGuard[], runs: readonly ScaleRun[]) {
  const [first] = guards
  if (first === undefined) return null
  const lead = `${derivedLabels.topIds}, leaderboard closed: `
  const tail = 'extra recomputes are O(1) guards'
  const firstCalls = `${countText(first.guard.closedLeaderboard)} of the ${countText(first.guard.extra)} ${tail}`
  if (runs.length === 1) return `${lead}${firstCalls}.`
  const runCount = summariesOf(runs).length
  const isSameInEveryRun =
    guards.length === runCount && guards.every(({ guard }) => isSameGuard(guard, first.guard))
  if (isSameInEveryRun) {
    return `${lead}${firstCalls} ${runCount === runs.length ? 'at every scale' : 'in every run'}.`
  }
  const where =
    guards.length === runCount
      ? ` ${runCount === runs.length ? 'at every scale' : 'in every run'}`
      : ` at ${namedScalesText(
          guards.map(({ scale }) => scale),
          runs.map(({ scale }) => scale),
        )}`
  return `${lead}${shareRangeText(guards)} of the ${tail}${where}.`
}

export type RecomputeNote = {
  breakdown: ExtraBreakdown | null
  estimate: number | null
  guardText: string | null
  isShownRun: boolean
}

type NoteContext = {
  passId: string
  scenario: Pick<PassScenario, 'userCount' | 'cpuSlowdown'>
}

export function recomputeNoteOf(
  technology: string,
  runs: readonly ScaleRun[],
  { passId, scenario }: NoteContext,
): RecomputeNote | null {
  if (!ranEarlierPorts(passId)) return null
  const breakdown = extraBreakdowns[technology] ?? null
  const estimate = narrowedSelectEstimates[technology] ?? null
  const guard = guardText(guardsOf(technology, runs), runs)
  if (breakdown === null && estimate === null && guard === null) return null
  return {
    breakdown,
    estimate,
    guardText: guard,
    isShownRun:
      isWorkedOutRun(scenario) && summariesOf(runs).every(({ summary }) => !isLostRun(summary)),
  }
}

export const workedOutText = `${countText(workedOutRun.userCount)} users at CPU ×${workedOutRun.cpuSlowdown} with every event delivered`

export function hasGuardNote(notes: readonly RecomputeNote[]) {
  return notes.some(({ guardText }) => guardText !== null)
}

export function hasWorkedOutNote(notes: readonly RecomputeNote[]) {
  return notes.some(({ breakdown, estimate }) => breakdown !== null || estimate !== null)
}
