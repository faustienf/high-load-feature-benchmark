import { byAscending } from '../core/byAscending.ts'
import type { RunResult, ScaleCell } from '../results/passTypes.ts'
import { isCounted } from './cellStats.ts'

function boardTimeOf(run: RunResult) {
  return run.boardEventTimeMs ?? Number.POSITIVE_INFINITY
}

function distanceBetween(left: number, right: number) {
  return left === right ? 0 : Math.abs(left - right)
}

function preferring<Item>(items: readonly Item[], isPreferred: (item: Item) => boolean) {
  const preferred = items.filter(isPreferred)
  return preferred.length > 0 ? preferred : items
}

function hasBoardTime(run: RunResult) {
  return run.boardEventTimeMs !== null
}

function hasDetails(run: RunResult) {
  return run.details !== null
}

function middleByBoardTime(runs: readonly RunResult[]): RunResult | null {
  const ordered = runs.toSorted((left, right) => byAscending(boardTimeOf(left), boardTimeOf(right)))
  return ordered[Math.floor(ordered.length / 2)] ?? null
}

function nearestWithDetails(runs: readonly RunResult[], boardTimeMs: number): RunResult | null {
  const distanceOf = (run: RunResult) => distanceBetween(boardTimeOf(run), boardTimeMs)
  const byDistance = runs
    .filter(hasDetails)
    .sort((left, right) => distanceOf(left) - distanceOf(right))
  return byDistance[0] ?? null
}

export function pickDetailsRun(cell: ScaleCell): RunResult | null {
  const candidates = preferring(cell.runs, isCounted)
  const middle = middleByBoardTime(preferring(candidates, hasBoardTime))
  if (middle === null || hasDetails(middle)) return middle
  return nearestWithDetails(candidates, boardTimeOf(middle))
}

export function keepDetailsOfPickedRun(cell: ScaleCell): ScaleCell {
  const picked = pickDetailsRun(cell)
  return {
    ...cell,
    runs: cell.runs.map((run) => (run === picked ? run : { ...run, details: null })),
  }
}
