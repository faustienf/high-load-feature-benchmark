import { isCounted } from '../../../analysis/cellStats.ts'
import { pickDetailsRun } from '../../../analysis/detailsRun.ts'
import { spreadOf } from '../../../analysis/spread.ts'
import type { RunResult } from '../../../results/passTypes.ts'
import type { AxisRange } from '../../charts/axisRange.ts'
import type { ScenarioData } from '../../data/scenarioData.ts'
import type { RatioFormat } from '../../format/numberText.ts'
import { ratioFormatter } from '../../format/numberText.ts'

export type RunDot = {
  order: number
  eventTimeMs: number
  ratio: number
  isDetails: boolean
  lane: number
}

export type SpreadRow = {
  technology: string
  runs: RunDot[]
  fastestMs: number
  medianMs: number
  spread: number
  laneCount: number
}

export type NoiseFacts = {
  lowestRatio: number
  medianRatio: number
  worstRatio: number
  firstFastest: number
  cells: number
  allCells: number
}

const ratioSteps = [0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 5] as const

const maxRatioTicks = 5

const ratioHeadroom = 1.02

const roundingTolerance = 1e-9

function countedTimeOf(run: RunResult) {
  return run.boardEventTimeMs === null || !isCounted(run) ? null : run.boardEventTimeMs
}

function cellMedianOf(data: ScenarioData, technology: string, scale: number) {
  const row = data.scoreboard.rows.find((candidate) => candidate.technology === technology)
  const stats = row?.cells[data.scoreboard.scales.indexOf(scale)]?.stats
  return stats?.boardEventTimeMs?.median ?? null
}

export function lanesOf(positions: readonly number[], minGap: number): number[] {
  const laneEnds: number[] = []
  const lanes = Array.from({ length: positions.length }, () => 0)
  const order = positions
    .map((_, index) => index)
    .sort((left, right) => {
      return (positions[left] ?? 0) - (positions[right] ?? 0)
    })
  for (const index of order) {
    const position = positions[index] ?? 0
    const free = laneEnds.findIndex((end) => position - end >= minGap)
    const lane = free === -1 ? laneEnds.length : free
    laneEnds[lane] = position
    lanes[index] = lane
  }
  return lanes
}

export function ratioAxisOf(highestRatio: number): AxisRange {
  const span = Math.max(highestRatio * ratioHeadroom - 1, 0)
  const step =
    ratioSteps.find((candidate) => span / candidate <= maxRatioTicks - 1) ?? ratioSteps.at(-1) ?? 1
  const stepCount = Math.max(Math.ceil(span / step - roundingTolerance), 1)
  const ticks = Array.from({ length: stepCount + 1 }, (_, index) =>
    Number((1 + index * step).toFixed(2)),
  )
  return { min: 1, max: ticks.at(-1) ?? 1 + step, ticks }
}

export function shareOnRatioAxis(axis: AxisRange, ratio: number) {
  return (ratio - axis.min) / (axis.max - axis.min)
}

export function spreadRowsAt(
  data: ScenarioData,
  technologies: readonly string[],
  scale: number,
): SpreadRow[] {
  return technologies.flatMap((technology) => {
    const cell = data.results[String(scale)]?.[technology]
    const medianMs = cellMedianOf(data, technology, scale)
    if (cell === undefined || medianMs === null) return []
    const details = pickDetailsRun(cell)
    const timed = cell.runs.flatMap((run, index) => {
      const eventTimeMs = countedTimeOf(run)
      return eventTimeMs === null ? [] : [{ run, order: index + 1, eventTimeMs }]
    })
    if (timed.length === 0) return []
    const fastestMs = Math.min(...timed.map((entry) => entry.eventTimeMs))
    const slowestMs = Math.max(...timed.map((entry) => entry.eventTimeMs))
    const runs = timed.map(({ run, order, eventTimeMs }) => ({
      order,
      eventTimeMs,
      ratio: eventTimeMs / fastestMs,
      isDetails: run === details,
      lane: 0,
    }))
    return [{ technology, runs, fastestMs, medianMs, spread: slowestMs / fastestMs, laneCount: 1 }]
  })
}

export function spreadFormatOf(data: ScenarioData, scale: number): RatioFormat {
  return ratioFormatter(spreadRowsAt(data, data.technologies, scale).map((row) => row.spread))
}

export function withLanes(rows: readonly SpreadRow[], axis: AxisRange, minGap: number) {
  return rows.map((row) => {
    const lanes = lanesOf(
      row.runs.map((run) => shareOnRatioAxis(axis, run.ratio)),
      minGap,
    )
    return {
      ...row,
      runs: row.runs.map((run, index) => ({ ...run, lane: lanes[index] ?? 0 })),
      laneCount: Math.max(...lanes, 0) + 1,
    }
  })
}

const spreadBarCells = 8

export function spreadBarText({ lowestRatio, medianRatio, worstRatio }: NoiseFacts) {
  const span = worstRatio - lowestRatio
  const share = span === 0 ? 0.5 : (medianRatio - lowestRatio) / span
  const before = Math.round(share * spreadBarCells)
  return `├${'─'.repeat(before)}●${'─'.repeat(spreadBarCells - before)}┤`
}

export function noiseOf(
  data: ScenarioData,
  technologies: readonly string[] = data.technologies,
): NoiseFacts | null {
  const ratios: number[] = []
  let firstFastest = 0
  let allCells = 0
  for (const cells of Object.values(data.results)) {
    for (const [technology, cell] of Object.entries(cells)) {
      if (!technologies.includes(technology)) continue
      allCells += 1
      const times = cell.runs.flatMap((run) => {
        const time = countedTimeOf(run)
        return time === null ? [] : [time]
      })
      if (times.length < 2 || times.length !== cell.runs.length) continue
      const fastest = Math.min(...times)
      ratios.push(Math.max(...times) / fastest)
      if (times[0] === fastest) firstFastest += 1
    }
  }
  const spread = spreadOf(ratios)
  if (spread === null) return null
  return {
    lowestRatio: spread.min,
    medianRatio: spread.median,
    worstRatio: spread.max,
    firstFastest,
    cells: ratios.length,
    allCells,
  }
}
