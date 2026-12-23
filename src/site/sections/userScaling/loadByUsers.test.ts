import { describe, expect, it } from 'vitest'
import { headroomBand } from '../../../analysis/headroom.ts'
import type { HeadroomCell } from '../../../analysis/scaleVerdicts.ts'
import { passScenarioLike, technologies } from '../../../analysis/testing/goldenCases.ts'
import type { UserCountSweep } from '../../../analysis/userCountSweep.ts'
import { buildUserCountSweep } from '../../../analysis/userCountSweep.ts'
import { lostText } from '../../format/numberText.ts'
import { buildPalette } from '../../palette/palette.ts'
import type { LoadCell, LoadRow, RoomStatus } from './loadByUsers.ts'
import {
  latencyColumnOf,
  loadBlockOf,
  loadColumnOf,
  loadProblemsOf,
  loadProblemText,
  loadRowSpeech,
  loadDeviationsOf,
  loadPathLabelsOf,
  loadPathOf,
  loadValueText,
  passLoadRowsOf,
  headroomRulerLabels,
  headroomRulerSpeech,
  headroomRulerText,
  roomStatusOf,
  sampleLoadPathOf,
  sharedLoadProblemOf,
  uncertainCellsNote,
} from './loadByUsers.ts'

const nbsp = '\u00a0'
const palette = buildPalette(technologies)
const nameOf = (technology: string) => palette.of(technology).label
const userCounts = [100, 400, 1600]

const sweep = buildUserCountSweep(
  userCounts.map((userCount) => ({
    userCount,
    results: passScenarioLike({ userCount, cpuSlowdown: 1 }).resultsByScale,
  })),
  technologies,
)

const passRows = passLoadRowsOf(sweep)
const column = loadColumnOf(sweep)

function rowOf(technology: string): LoadRow {
  const row = passRows.find((candidate) => candidate.technology === technology)
  if (row === undefined) throw new Error(`no row for ${technology}`)
  return row
}

function statusesAt(index: number) {
  return Object.fromEntries(passRows.map((row) => [row.technology, row.cells[index]?.status]))
}

function headroomCell(loadPercent: number, deliveredPercent: number): HeadroomCell {
  return {
    scale: 1,
    isTimedOut: false,
    band: headroomBand(loadPercent, deliveredPercent),
    isBandUncertain: false,
    endLoadPercent: { median: loadPercent, min: loadPercent, max: loadPercent },
    endLoadRunCount: 3,
    deliveredPercent,
    uiLatencyP95Ms: 5,
  }
}

function withHeadroomAt(
  from: UserCountSweep,
  technology: string,
  index: number,
  update: (headroom: HeadroomCell | null) => HeadroomCell | null,
): UserCountSweep {
  return {
    ...from,
    rows: from.rows.map((row) =>
      row.technology !== technology
        ? row
        : {
            ...row,
            headroomByUserCount: row.headroomByUserCount.map((headroom, at) =>
              at === index ? update(headroom) : headroom,
            ),
          },
    ),
  }
}

function withLoads(loadsOf: (technology: string) => readonly number[]): UserCountSweep {
  return {
    ...sweep,
    rows: sweep.rows.map((row) => ({
      ...row,
      headroomByUserCount: loadsOf(row.technology).map((load) => headroomCell(load, 100)),
    })),
  }
}

function problemRow(technology: string, statuses: readonly RoomStatus[]): LoadRow {
  return {
    technology,
    cells: statuses.map((status, index): LoadCell => ({
      userCount: userCounts[index] ?? 0,
      headroom: headroomCell(10, 100),
      stats: null,
      load: { median: 10, min: 10, max: 10 },
      status,
      lostPercent: null,
      latencyMs: null,
    })),
  }
}

describe('main-thread load by user count', () => {
  it('gives every library room at 100 and 400 users', () => {
    for (const index of [0, 1]) {
      expect(Object.values(statusesAt(index))).toEqual(passRows.map(() => 'room'))
    }
  })

  it('splits the libraries at 1,600 users', () => {
    expect(statusesAt(2)).toEqual({
      reatom: 'room',
      redux: 'behind',
      jotai: 'tight',
      nanostores: 'room',
      zustand: 'tight',
      xstate: 'room',
      'tanstack-query': 'behind',
    })
  })

  it('reads lost events, a full load, a timeout and no load in that order', () => {
    expect(roomStatusOf(headroomCell(70, 95))).toBe('behind')
    expect(roomStatusOf(headroomCell(97, 100))).toBe('full')
    expect(roomStatusOf(headroomCell(85, 100))).toBe('tight')
    expect(roomStatusOf(headroomCell(80, 100))).toBe('room')
    expect(roomStatusOf({ ...headroomCell(10, 100), isTimedOut: true, band: 'saturated' })).toBe(
      'timedOut',
    )
    expect(roomStatusOf({ ...headroomCell(10, 100), band: null, endLoadPercent: null })).toBeNull()
  })

  it('names the problem with the user counts where it holds', () => {
    const [problem] = loadProblemsOf(rowOf('redux'))
    if (problem === undefined) throw new Error('no problem for redux')
    expect(loadProblemText(problem, userCounts)).toBe(`fell behind at 1,600${nbsp}users`)
    expect(loadProblemsOf(rowOf('reatom'))).toEqual([])
  })

  it('notes the cells whose runs fall on both sides of a headroom line', () => {
    expect(uncertainCellsNote(passRows, column, nameOf)).toBe(
      `Runs on both sides of a headroom line: Redux Toolkit at 400${nbsp}users, 72.5–97.0%; TanStack Query at 400${nbsp}users, 49.8–57.3%.`,
    )
  })

  it('prints the share of events lost where the median of the counted runs lost some', () => {
    const lost = passRows.flatMap(({ technology, cells }) =>
      cells.flatMap(({ lostPercent }) =>
        lostPercent === null ? [] : [[technology, lostText(lostPercent)]],
      ),
    )
    expect(lost).toEqual([
      ['redux', '5%'],
      ['tanstack-query', '3%'],
    ])
  })

  it('flags a UI latency p95 from 100 ms only where it reaches that', () => {
    const latencyColumn = latencyColumnOf(sweep)
    const flagged = passRows.flatMap(({ technology, cells }) =>
      cells.flatMap(({ userCount, latencyMs }) =>
        latencyMs === null ? [] : [[technology, userCount, latencyColumn.value(latencyMs)]],
      ),
    )
    expect(flagged).toEqual([
      ['redux', 1600, '4,486 ms'],
      ['zustand', 1600, '144 ms'],
      ['tanstack-query', 1600, '4,783 ms'],
    ])
  })

  it('prints every load with one decimal from the whole pass', () => {
    expect(rowOf('tanstack-query').cells.map((cell) => loadValueText(cell, column))).toEqual([
      '27.0%',
      '51.7%',
      '99.8%',
    ])
  })

  it('keeps the digits of the whole pass with only one library shown', () => {
    const reatomOnly = loadBlockOf(sweep, ['reatom'])
    expect(reatomOnly.rows.map(({ technology }) => technology)).toEqual(['reatom'])
    expect(reatomOnly.rows[0]?.cells.map((cell) => loadValueText(cell, reatomOnly.column))).toEqual(
      ['12.8%', '17.6%', '51.6%'],
    )
    expect(reatomOnly.latencyColumn.value(144)).toBe('144 ms')
  })

  it('labels the marks with their loads and the last one with the unit', () => {
    const labels = loadPathLabelsOf(rowOf('redux'), column)
    expect(labels.map(({ userCount, text, status }) => [userCount, text, status])).toEqual([
      [100, '62.9', 'room'],
      [400, '79.2', 'room'],
      [1600, '97.0%', 'behind'],
    ])
  })

  it('names the user counts when a load falls, in the order of the strip', () => {
    const falling = withLoads(() => [20, 10, 50])
    const { rows, column: fallingColumn } = loadBlockOf(falling, ['reatom'])
    const [row] = rows
    if (row === undefined) throw new Error('no row for reatom')
    expect(loadPathLabelsOf(row, fallingColumn).map(({ text }) => text)).toEqual([
      '400: 10',
      '100: 20',
      '1,600: 50%',
    ])
  })

  it('tells apart two strips that miss a different user count', () => {
    const textsWithout = (index: number) => {
      const [row] = loadBlockOf(
        withHeadroomAt(sweep, 'reatom', index, () => null),
        ['reatom'],
      ).rows
      if (row === undefined) throw new Error('no row for reatom')
      return loadPathLabelsOf(row, column).map(({ text }) => text)
    }
    expect(textsWithout(0)).toEqual(['400: 17.6', '1,600: 51.6%'])
    expect(textsWithout(1)).toEqual(['100: 12.8', '1,600: 51.6%'])
  })

  it('says every load with its user count, the missing ones too', () => {
    const noRun = withHeadroomAt(sweep, 'redux', 0, () => null)
    const timedOut = withHeadroomAt(noRun, 'redux', 1, (headroom) =>
      headroom === null ? null : { ...headroom, isTimedOut: true, endLoadPercent: null },
    )
    const [row] = loadBlockOf(timedOut, ['redux']).rows
    if (row === undefined) throw new Error('no row for redux')
    expect(loadRowSpeech(row, column)).toBe(
      `no run at 100${nbsp}users, timed out at 400${nbsp}users and 97.0%, fell behind at 1,600${nbsp}users`,
    )
    expect(loadPathLabelsOf(row, column).map(({ text }) => text)).toEqual(['1,600: 97.0%'])
  })

  it('draws one path per library from its lowest load to its highest', () => {
    const path = loadPathOf(rowOf('redux'))
    if (path === null) throw new Error('no path for redux')
    const shares = rowOf('redux').cells.map(({ load }) => (load?.median ?? 0) / 100)
    expect(path.marks).toEqual([
      { userCount: 100, share: shares[0], isLast: false, isLost: false },
      { userCount: 400, share: shares[1], isLast: false, isLost: false },
      { userCount: 1600, share: shares[2], isLast: true, isLost: true },
    ])
    expect([path.lowestShare, path.highestShare]).toEqual([shares[0], shares[2]])
  })

  it('samples a path for the key with one mark per user count, the last at its end', () => {
    const { marks, lowestShare, highestShare } = sampleLoadPathOf(userCounts)
    expect(marks.map(({ userCount, share, isLast }) => [userCount, share, isLast])).toEqual([
      [100, 0, false],
      [400, 0.25, false],
      [1600, 1, true],
    ])
    expect([lowestShare, highestShare]).toEqual([0, 1])
  })

  it('covers a load that falls as the users grow', () => {
    const [row] = loadBlockOf(
      withLoads(() => [20, 10, 50]),
      ['reatom'],
    ).rows
    if (row === undefined) throw new Error('no row for reatom')
    expect(loadPathOf(row)).toMatchObject({ lowestShare: 0.1, highestShare: 0.5 })
  })

  it('leaves the last mark out when the last user count has no load', () => {
    const noRun = withHeadroomAt(sweep, 'reatom', 2, () => null)
    const [row] = loadBlockOf(noRun, ['reatom']).rows
    if (row === undefined) throw new Error('no row for reatom')
    expect(loadPathOf(row)?.marks.map(({ userCount, isLast }) => [userCount, isLast])).toEqual([
      [100, false],
      [400, false],
    ])
    const unread = { ...row, cells: row.cells.map((cell) => ({ ...cell, load: null })) }
    expect(loadPathOf(unread)).toBeNull()
  })

  it('names the user count of a deviation unless the verdict just did', () => {
    const namedByVerdict = (row: LoadRow, hasVerdict = true) =>
      loadDeviationsOf(row, hasVerdict).map(({ cell, isNamedByVerdict }) => [
        cell.userCount,
        isNamedByVerdict,
      ])
    const withLatencyAt = (technology: string, indexes: readonly number[]): LoadRow => ({
      technology,
      cells: rowOf(technology).cells.map((cell, index) => ({
        ...cell,
        latencyMs: indexes.includes(index) ? 144 : null,
      })),
    })
    expect(namedByVerdict(rowOf('redux'))).toEqual([[1600, true]])
    expect(namedByVerdict(rowOf('redux'), false)).toEqual([[1600, false]])
    expect(namedByVerdict(rowOf('reatom'))).toEqual([])
    expect(namedByVerdict(withLatencyAt('reatom', [2]))).toEqual([[1600, false]])
    expect(namedByVerdict(withLatencyAt('jotai', [2]))).toEqual([[1600, true]])
    expect(namedByVerdict(withLatencyAt('jotai', [1]))).toEqual([[400, false]])
    expect(namedByVerdict(withLatencyAt('jotai', [1, 2]))).toEqual([
      [400, false],
      [1600, false],
    ])
  })

  it('says a verdict once only when a hidden library shares it too', () => {
    const others = technologies.filter((technology) => technology !== 'reatom')
    const brokenByHidden = withLoads((technology) =>
      technology === 'reatom' ? [10, 10, 10] : [10, 10, 85],
    )
    const shown = loadBlockOf(brokenByHidden, others)
    expect(sharedLoadProblemOf(shown.rows)).toEqual({ status: 'tight', userCounts: [1600] })
    expect(shown.sharedProblem).toBeNull()
    expect(loadBlockOf(brokenByHidden, technologies).sharedProblem).toBeNull()
    const everywhere = withLoads(() => [10, 10, 85])
    expect(loadBlockOf(everywhere, ['reatom']).sharedProblem).toEqual({
      status: 'tight',
      userCounts: [1600],
    })
  })

  it('says a verdict once only when every library of the pass shares it', () => {
    expect(sharedLoadProblemOf(passRows)).toBeNull()
    const tight = ['room', 'room', 'tight'] as const
    const shared = [problemRow('jotai', tight), problemRow('zustand', tight)]
    expect(sharedLoadProblemOf(shared)).toEqual({ status: 'tight', userCounts: [1600] })
    expect(sharedLoadProblemOf([...shared, problemRow('reatom', ['room', 'room', 'room'])])).toBe(
      null,
    )
    expect(
      sharedLoadProblemOf([...shared, problemRow('redux', ['room', 'tight', 'tight'])]),
    ).toBeNull()
    expect(sharedLoadProblemOf([problemRow('jotai', tight)])).toBeNull()
  })

  it('draws the headroom lines and the room under each as one ruler', () => {
    expect(headroomRulerText).toBe('┊ 33 ×3 ┊ 50 ×2 ┊ 80 ×1.25 ┊ 95 ×1')
    expect(headroomRulerSpeech).toBe(
      'headroom lines at 33, 50, 80 and 95% load, with ×3, ×2, ×1.25 and almost no room under them',
    )
    expect(headroomRulerLabels).toEqual([
      { share: 0.33, loadText: '33%', roomText: '×3' },
      { share: 0.5, loadText: '50%', roomText: '×2' },
      { share: 0.8, loadText: '80%', roomText: '×1.25' },
      { share: 0.95, loadText: '95%', roomText: '×1' },
    ])
  })
})
