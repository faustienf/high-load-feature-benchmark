import type { CellStats } from '../../../analysis/cellStats.ts'
import { headroomLoadLimits } from '../../../analysis/headroom.ts'
import type { HeadroomCell } from '../../../analysis/scaleVerdicts.ts'
import { fullDeliveryPercent } from '../../../analysis/scoreboard.ts'
import type { Spread } from '../../../analysis/spread.ts'
import type { UserCountSweep } from '../../../analysis/userCountSweep.ts'
import { bandRooms, fullLoadPercent, roomRatioText } from '../../data/headroomBands.ts'
import type { AlignedColumn } from '../../format/alignedFormat.ts'
import { alignedColumn, withColumnUnit } from '../../format/alignedFormat.ts'
import { listText } from '../../format/listText.ts'
import { countText } from '../../format/numberText.ts'
import type { NameOf } from '../blocks/blockText.ts'
import { missingRunText, noReadingText } from '../blocks/blockText.ts'
import { noticeableDelayMs, waitStatusText } from '../internals/longestWait.ts'
import { hasAnyCell } from './userCountGrid.ts'
import { namedUserCountsText, usersText } from './userCountText.ts'

export type RoomStatus = 'room' | 'tight' | 'full' | 'behind' | 'timedOut'

export type ProblemStatus = Exclude<RoomStatus, 'room'>

export type LoadCell = {
  userCount: number
  headroom: HeadroomCell | null
  stats: CellStats | null
  load: Spread | null
  status: RoomStatus | null
  lostPercent: number | null
  latencyMs: number | null
}

export type LoadRow = {
  technology: string
  cells: readonly LoadCell[]
}

export type LoadProblem = {
  status: ProblemStatus
  userCounts: number[]
}

const { large, medium, small, minimal } = headroomLoadLimits

const headroomLinePercents = [large, medium, small, minimal] as const

export const headroomLineShares = headroomLinePercents.map((percent) => percent / fullLoadPercent)

export const headroomRulerLabels = headroomLinePercents.map((percent) => ({
  share: percent / fullLoadPercent,
  loadText: `${countText(percent)}%`,
  roomText: roomRatioText(percent),
}))

function roomSpeechOf(percent: number) {
  return percent === minimal ? bandRooms.minimal : roomRatioText(percent)
}

export const headroomRulerText = headroomLinePercents
  .map((percent) => `┊ ${countText(percent)} ${roomRatioText(percent)}`)
  .join(' ')

export const headroomRulerSpeech = `headroom lines at ${listText(headroomLinePercents.map(countText))}% load, with ${listText(headroomLinePercents.map(roomSpeechOf))} under them`

export const roomStatusText: Readonly<Record<ProblemStatus, string>> = {
  tight: bandRooms.minimal,
  full: bandRooms.saturated,
  behind: waitStatusText.behind,
  timedOut: 'timed out',
}

export function roomStatusOf(headroom: HeadroomCell): RoomStatus | null {
  if (headroom.isTimedOut) return 'timedOut'
  if (headroom.deliveredPercent !== null && headroom.deliveredPercent < fullDeliveryPercent) {
    return 'behind'
  }
  switch (headroom.band) {
    case 'minimal':
      return 'tight'
    case 'saturated':
      return 'full'
    case 'large':
    case 'medium':
    case 'small':
      return 'room'
    case null:
      return null
  }
}

function isProblemStatus(status: RoomStatus | null): status is ProblemStatus {
  return status !== null && status !== 'room'
}

function isNoticeableLatency(ms: number | null): ms is number {
  return ms !== null && ms >= noticeableDelayMs
}

function loadShare(loadPercent: number) {
  return Math.min(1, Math.max(0, loadPercent / fullLoadPercent))
}

function lostPercentOf(headroom: HeadroomCell | null) {
  const delivered = headroom?.deliveredPercent ?? null
  return delivered !== null && delivered < fullDeliveryPercent
    ? fullDeliveryPercent - delivered
    : null
}

function noticeableLatencyOf(headroom: HeadroomCell | null) {
  const latencyMs = headroom?.uiLatencyP95Ms ?? null
  return isNoticeableLatency(latencyMs) ? latencyMs : null
}

function loadCellOf(
  headroom: HeadroomCell | null,
  stats: CellStats | null,
  userCount: number,
): LoadCell {
  return {
    userCount,
    headroom,
    stats,
    load: headroom?.endLoadPercent ?? null,
    status: headroom === null ? null : roomStatusOf(headroom),
    lostPercent: lostPercentOf(headroom),
    latencyMs: noticeableLatencyOf(headroom),
  }
}

export function loadRowsOf(sweep: UserCountSweep, technologies: readonly string[]): LoadRow[] {
  return sweep.rows
    .filter((row) => technologies.includes(row.technology) && hasAnyCell(row))
    .map((row) => ({
      technology: row.technology,
      cells: sweep.userCounts.map((userCount, index) =>
        loadCellOf(
          row.headroomByUserCount[index] ?? null,
          row.byUserCount[index] ?? null,
          userCount,
        ),
      ),
    }))
}

export function passLoadRowsOf(sweep: UserCountSweep): LoadRow[] {
  return loadRowsOf(
    sweep,
    sweep.rows.map(({ technology }) => technology),
  )
}

export function loadColumnOf(sweep: UserCountSweep): AlignedColumn {
  return alignedColumn(
    sweep.rows.flatMap(({ headroomByUserCount }) =>
      headroomByUserCount.map((headroom) => headroom?.endLoadPercent ?? null),
    ),
    '%',
  )
}

export function latencyColumnOf(sweep: UserCountSweep): AlignedColumn {
  return alignedColumn(
    sweep.rows.flatMap(({ headroomByUserCount }) =>
      headroomByUserCount.map((headroom) => headroom?.uiLatencyP95Ms ?? null),
    ),
    'ms',
  )
}

export function isLoadMeasured(passRows: readonly LoadRow[]) {
  return passRows.some(({ cells }) =>
    cells.some(({ load, status }) => load !== null || status === 'timedOut'),
  )
}

export function loadValueText(cell: LoadCell, column: AlignedColumn) {
  if (cell.headroom === null) return missingRunText
  if (cell.status === 'timedOut') return roomStatusText.timedOut
  return cell.load === null ? noReadingText : column.value(cell.load.median)
}

function loadCellSpeech(cell: LoadCell, column: AlignedColumn) {
  const value = loadValueText(cell, column)
  return isProblemStatus(cell.status) && cell.status !== 'timedOut'
    ? `${value}, ${roomStatusText[cell.status]}`
    : value
}

export function loadRowSpeech(row: LoadRow, column: AlignedColumn) {
  return listText(
    row.cells.map((cell) => `${loadCellSpeech(cell, column)} at ${usersText(cell.userCount)}`),
  )
}

function hasDeviation(cell: LoadCell) {
  return cell.lostPercent !== null || cell.latencyMs !== null
}

export type LoadPathMark = {
  userCount: number
  share: number
  isLast: boolean
  isLost: boolean
}

export type LoadPathLabel = {
  userCount: number
  share: number
  text: string
  status: RoomStatus | null
}

export type LoadPath = {
  marks: readonly LoadPathMark[]
  lowestShare: number
  highestShare: number
}

export function loadPathOf(row: LoadRow): LoadPath | null {
  const lastCell = row.cells.at(-1)
  const marks = row.cells.flatMap((cell): LoadPathMark[] =>
    cell.load === null
      ? []
      : [
          {
            userCount: cell.userCount,
            share: loadShare(cell.load.median),
            isLast: cell === lastCell,
            isLost: cell.status === 'behind',
          },
        ],
  )
  if (marks.length === 0) return null
  const shares = marks.map(({ share }) => share)
  return { marks, lowestShare: Math.min(...shares), highestShare: Math.max(...shares) }
}

export function sampleLoadPathOf(userCounts: readonly number[]): LoadPath {
  const lastIndex = userCounts.length - 1
  const marks = userCounts.map((userCount, index) => ({
    userCount,
    share: lastIndex === 0 ? 1 : (index / lastIndex) ** 2,
    isLast: index === lastIndex,
    isLost: false,
  }))
  return { marks, lowestShare: marks[0]?.share ?? 0, highestShare: 1 }
}

function isRising(shares: readonly number[]) {
  return shares.every((share, index) => share >= (shares[index - 1] ?? 0))
}

export function loadPathLabelsOf(row: LoadRow, column: AlignedColumn): LoadPathLabel[] {
  const loads = row.cells.flatMap(({ userCount, load, status }) =>
    load === null
      ? []
      : [{ userCount, status, share: loadShare(load.median), number: column.number(load.median) }],
  )
  const namesUserCounts =
    loads.length < row.cells.length || !isRising(loads.map(({ share }) => share))
  return loads
    .toSorted((left, right) => left.share - right.share)
    .map(({ userCount, share, status, number }, index) => {
      const value = index === loads.length - 1 ? withColumnUnit(number, column.unit) : number
      return {
        userCount,
        share,
        status,
        text: namesUserCounts ? `${countText(userCount)}: ${value}` : value,
      }
    })
}

export function hasLostCell(rows: readonly LoadRow[]) {
  return rows.some(({ cells }) => cells.some(({ status }) => status === 'behind'))
}

export function hasNoticeableLatency(rows: readonly LoadRow[]) {
  return rows.some(({ cells }) => cells.some(({ latencyMs }) => latencyMs !== null))
}

export function loadProblemsOf(row: LoadRow): LoadProblem[] {
  const problems: LoadProblem[] = []
  for (const { userCount, status } of row.cells) {
    if (!isProblemStatus(status)) continue
    const known = problems.find((problem) => problem.status === status)
    if (known === undefined) problems.push({ status, userCounts: [userCount] })
    else known.userCounts.push(userCount)
  }
  return problems
}

export function isLoadProblemEverywhere(row: LoadRow, problems: readonly LoadProblem[]) {
  const [only] = problems
  const cellCount = row.cells.filter(({ headroom }) => headroom !== null).length
  return problems.length === 1 && only?.userCounts.length === cellCount
}

export type LoadDeviation = {
  cell: LoadCell
  isNamedByVerdict: boolean
}

export function loadDeviationsOf(row: LoadRow, hasVerdict: boolean): LoadDeviation[] {
  const deviating = row.cells.filter(hasDeviation)
  const problems = loadProblemsOf(row)
  const namedUserCounts =
    hasVerdict && problems.length === 1 && !isLoadProblemEverywhere(row, problems)
      ? (problems[0]?.userCounts ?? [])
      : []
  return deviating.map((cell) => ({
    cell,
    isNamedByVerdict:
      deviating.length === 1 &&
      namedUserCounts.length === 1 &&
      namedUserCounts[0] === cell.userCount,
  }))
}

export function loadProblemText(problem: LoadProblem, allUserCounts: readonly number[]) {
  return `${roomStatusText[problem.status]} at ${namedUserCountsText(problem.userCounts, allUserCounts)}`
}

function isSameProblem(problem: LoadProblem, other: LoadProblem) {
  return problem.status === other.status && problem.userCounts.join() === other.userCounts.join()
}

export function sharedLoadProblemOf(passRows: readonly LoadRow[]): LoadProblem | null {
  if (passRows.length < 2) return null
  const onlyProblems = passRows.map((row) => {
    const problems = loadProblemsOf(row)
    return problems.length === 1 ? (problems[0] ?? null) : null
  })
  const [first] = onlyProblems
  if (first === undefined || first === null) return null
  return onlyProblems.every((problem) => problem !== null && isSameProblem(problem, first))
    ? first
    : null
}

export type LoadBlock = {
  rows: LoadRow[]
  passRows: LoadRow[]
  column: AlignedColumn
  latencyColumn: AlignedColumn
  sharedProblem: LoadProblem | null
}

export function loadBlockOf(
  sweep: UserCountSweep,
  visibleTechnologies: readonly string[],
): LoadBlock {
  const passRows = passLoadRowsOf(sweep)
  const column = loadColumnOf(sweep)
  return {
    rows: loadRowsOf(sweep, visibleTechnologies),
    passRows,
    column,
    latencyColumn: latencyColumnOf(sweep),
    sharedProblem: sharedLoadProblemOf(passRows),
  }
}

function hasLostRun(stats: CellStats | null) {
  return (
    stats !== null &&
    stats.deliveredPercent.min < fullDeliveryPercent &&
    stats.deliveredPercent.median >= fullDeliveryPercent
  )
}

function uncertainCellText(
  technology: string,
  cell: LoadCell,
  column: AlignedColumn,
  nameOf: NameOf,
) {
  const range =
    cell.load === null ? null : column.spread(cell.load.median, cell.load.min, cell.load.max).range
  return [
    `${nameOf(technology)} at ${usersText(cell.userCount)}`,
    ...(range === null ? [] : [range]),
    ...(hasLostRun(cell.stats) ? ['a run lost events'] : []),
  ].join(', ')
}

export function uncertainCellsNote(
  rows: readonly LoadRow[],
  column: AlignedColumn,
  nameOf: NameOf,
): string | null {
  const cells = rows.flatMap(({ technology, cells }) =>
    cells
      .filter(({ headroom }) => headroom?.isBandUncertain === true)
      .map((cell) => uncertainCellText(technology, cell, column, nameOf)),
  )
  return cells.length === 0 ? null : `Runs on both sides of a headroom line: ${cells.join('; ')}.`
}

export function noLoadReadingNotes(
  rows: readonly LoadRow[],
  nameOf: NameOf,
  allUserCounts: readonly number[],
): string[] {
  return rows.flatMap(({ technology, cells }) => {
    const missing = cells
      .filter(({ headroom, load }) => headroom !== null && !headroom.isTimedOut && load === null)
      .map(({ userCount }) => userCount)
    return missing.length === 0
      ? []
      : [
          `No load reading for ${nameOf(technology)} at ${namedUserCountsText(missing, allUserCounts)}.`,
        ]
  })
}
