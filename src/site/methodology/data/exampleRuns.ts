import { spreadOf } from '../../../analysis/spread.ts'

export type ExampleRuns = readonly [number, ...number[]]

export const oddRuns: ExampleRuns = [41, 44, 52]

export const evenRuns: ExampleRuns = [41, 44, 46, 52]

export function medianOf(runs: ExampleRuns) {
  return spreadOf(runs)?.median ?? runs[0]
}

export function middleRunsOf(runs: ExampleRuns) {
  const median = medianOf(runs)
  const lower = runs.findLast((run) => run <= median) ?? median
  const upper = runs.find((run) => run >= median) ?? median
  return lower === upper ? [upper] : [lower, upper]
}

export function detailsRunOf(runs: ExampleRuns) {
  return middleRunsOf(runs).at(-1) ?? runs[0]
}
