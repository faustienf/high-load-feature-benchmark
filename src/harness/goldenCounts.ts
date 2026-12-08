import type { DerivedName } from '../core/types.ts'
import { countsOfRun, compareCells, isSameCell } from './pinnedCounts.ts'
import type { CellCounts, CountedRun, GateCell, PinnedScenario } from './pinnedCounts.ts'

export const referenceTechnology = 'reference'

export const goldenRows: readonly string[] = [
  'reatom',
  'jotai',
  'redux',
  'nanostores',
  'tanstack-query',
  'xstate',
  'zustand',
]

export const recordOnlyRows: readonly string[] = ['tanstack-query']

const timerMovedApprovals: Readonly<Record<string, readonly DerivedName[]>> = {
  nanostores: ['selectedDetails'],
}

export function approvedTimerMovedValuesOf(technology: string): readonly DerivedName[] {
  return Object.hasOwn(timerMovedApprovals, technology)
    ? (timerMovedApprovals[technology] ?? [])
    : []
}

export function hasGoldenRow(technology: string) {
  return (
    technology === referenceTechnology ||
    (goldenRows.includes(technology) && !recordOnlyRows.includes(technology))
  )
}

export type GoldenRun = GateCell & { row: string; counts: CellCounts }

export type GoldenCounts = { scenario: PinnedScenario; runs: readonly GoldenRun[] }

type GoldenCountedRun = Omit<CountedRun, 'delivery'> & CountedRun['delivery']

type GoldenScenario = {
  scenario: PinnedScenario & { userCount: number }
  countsByScale: Readonly<Record<string, Readonly<Record<string, { counted: GoldenCountedRun[] }>>>>
}

type GoldenFile = { scenarios: readonly GoldenScenario[] }

const gatedCpuSlowdown = 1

function countsOfGoldenRun(run: GoldenCountedRun): CellCounts {
  const { scheduled, delivered, deliveredBoardEvents } = run
  return countsOfRun({ ...run, delivery: { scheduled, delivered, deliveredBoardEvents } })
}

function sameScenario(left: PinnedScenario, right: PinnedScenario) {
  return (
    left.durationMs === right.durationMs &&
    left.startScoreRate === right.startScoreRate &&
    left.endScoreRate === right.endScoreRate &&
    left.cpuSlowdown === right.cpuSlowdown
  )
}

export function readGoldenCounts(golden: unknown): GoldenCounts {
  const { scenarios } = golden as GoldenFile
  const gated = scenarios.filter(({ scenario }) => scenario.cpuSlowdown === gatedCpuSlowdown)
  const first = gated[0]
  if (first === undefined) throw new Error('the golden counts have no scenario at CPU x1')
  const { durationMs, startScoreRate, endScoreRate, cpuSlowdown } = first.scenario
  const scenario: PinnedScenario = { durationMs, startScoreRate, endScoreRate, cpuSlowdown }
  const runs = gated.flatMap((each) => {
    if (!sameScenario(each.scenario, scenario)) {
      throw new Error('the golden scenarios at CPU x1 differ in more than the user count')
    }
    return Object.entries(each.countsByScale).flatMap(([scale, byRow]) =>
      Object.entries(byRow).flatMap(([row, cell]) =>
        cell.counted.slice(0, 1).map((run): GoldenRun => ({
          row,
          users: each.scenario.userCount,
          scale: Number(scale),
          counts: countsOfGoldenRun(run),
        })),
      ),
    )
  })
  return { scenario, runs }
}

function rowsOf(golden: GoldenCounts) {
  return [...new Set(golden.runs.map(({ row }) => row))]
}

function hasExactRecomputes({ counts }: GoldenRun) {
  return Object.values(counts.recomputes).every(({ actual, reference }) => actual === reference)
}

export function goldenRowsFor(technology: string, golden: GoldenCounts): string[] {
  const rows = rowsOf(golden)
  if (technology === referenceTechnology) {
    return rows.filter((row) =>
      golden.runs.filter((run) => run.row === row).every(hasExactRecomputes),
    )
  }
  return rows.includes(technology) && !recordOnlyRows.includes(technology) ? [technology] : []
}

function uniqueCells(cells: readonly GateCell[]): GateCell[] {
  const unique: GateCell[] = []
  for (const { users, scale } of cells) {
    if (!unique.some((cell) => isSameCell(cell, { users, scale }))) unique.push({ users, scale })
  }
  return unique.sort(compareCells)
}

export function gateCells(golden: GoldenCounts): GateCell[] {
  return uniqueCells(golden.runs)
}

export function goldenRunAt(row: string, cell: GateCell, golden: GoldenCounts) {
  return golden.runs.find((run) => run.row === row && isSameCell(run, cell))
}

export function goldenRunsAt(technology: string, cell: GateCell, golden: GoldenCounts) {
  return goldenRowsFor(technology, golden).flatMap((row) => {
    const run = goldenRunAt(row, cell, golden)
    return run === undefined ? [] : [run]
  })
}
