import { recomputeTotalsOf } from '../../analysis/workPerEvent.ts'
import type { PassScenario, RunSummary } from '../../results/passTypes.ts'
import { fixedNumber, formatFixed } from '../format/alignedFormat.ts'
type RunConditions = Pick<PassScenario, 'userCount' | 'cpuSlowdown'>

export const workedOutRun: RunConditions = { userCount: 400, cpuSlowdown: 1 }

export const workedOutReference = 34005

export function isWorkedOutRun({ userCount, cpuSlowdown }: RunConditions) {
  return userCount === workedOutRun.userCount && cpuSlowdown === workedOutRun.cpuSlowdown
}

export type RecomputeMechanism = 'tracked' | 'fixedInputs' | 'componentSelectors' | 'querySelect'

export const recomputeMechanisms: Readonly<Record<string, RecomputeMechanism>> = {
  reatom: 'tracked',
  jotai: 'tracked',
  redux: 'fixedInputs',
  nanostores: 'fixedInputs',
  zustand: 'componentSelectors',
  xstate: 'componentSelectors',
  'tanstack-query': 'querySelect',
}

const mechanismsWithFixedInputs: readonly RecomputeMechanism[] = ['fixedInputs', 'querySelect']

export function hasFixedInputs(technology: string) {
  const mechanism = recomputeMechanisms[technology]
  return mechanism !== undefined && mechanismsWithFixedInputs.includes(mechanism)
}

export const extraCauses = ['duplicateSubscriber', 'noInputMemo', 'reactRechecks'] as const

export type ExtraCause = (typeof extraCauses)[number]

export type ExtraBreakdown = Readonly<Record<ExtraCause, number>>

export const extraBreakdowns: Readonly<Record<string, ExtraBreakdown>> = {
  zustand: { duplicateSubscriber: 9066, noInputMemo: 29457, reactRechecks: 23260 },
  xstate: { duplicateSubscriber: 9066, noInputMemo: 29457, reactRechecks: 0 },
}

export const narrowedSelectEstimates: Readonly<Record<string, number>> = {
  'tanstack-query': 46584,
}

const shownShareDigits = 2

const shownShareUnits = 10 ** shownShareDigits

export function shareOfReference(calls: number) {
  return calls / workedOutReference
}

export function shareText(calls: number) {
  return fixedNumber(shareOfReference(calls), shownShareDigits)
}

export function callsRatioText(calls: number) {
  return formatFixed(shareOfReference(calls), '×', shownShareDigits)
}

export function breakdownRatioOf(breakdown: ExtraBreakdown) {
  let actual = workedOutReference
  for (const cause of extraCauses) actual += breakdown[cause]
  return shareOfReference(actual)
}

export function breakdownTotalText(breakdown: ExtraBreakdown) {
  return formatFixed(breakdownRatioOf(breakdown), '×', shownShareDigits)
}

function shownUnitsOf(text: string) {
  return Math.round(Number(text.replace(/[^\d.]/g, '')) * shownShareUnits)
}

export function breakdownAddsUp(breakdown: ExtraBreakdown) {
  let shownParts = shownShareUnits
  for (const cause of extraCauses) shownParts += shownUnitsOf(shareText(breakdown[cause]))
  return shownParts === shownUnitsOf(breakdownTotalText(breakdown))
}

export type GuardCalls = { closedLeaderboard: number; extra: number }

export function guardCallsOf(technology: string, summary: RunSummary): GuardCalls | null {
  if (!hasFixedInputs(technology)) return null
  const { actual, reference } = summary.recomputes.topIds
  const closedLeaderboard = actual - reference
  if (closedLeaderboard <= 0) return null
  const totals = recomputeTotalsOf(summary)
  return { closedLeaderboard, extra: totals.actual - totals.reference }
}
