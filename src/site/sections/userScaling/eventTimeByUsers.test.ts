import { describe, expect, it } from 'vitest'
import type { Spread } from '../../../analysis/spread.ts'
import { buildStatsByScale } from '../../../analysis/statsByScale.ts'
import { passScenarioLike, technologies } from '../../../analysis/testing/goldenCases.ts'
import { buildUserCountSweep } from '../../../analysis/userCountSweep.ts'
import { chartColumns } from '../../charts/chartColumns.ts'
import { buildPalette } from '../../palette/palette.ts'
import { stripLabelsOf, stripPathOf } from '../blocks/dotStrip.ts'
import type { EventRow } from './eventTimeByUsers.ts'
import {
  eventAxisOf,
  eventColumnsOf,
  eventNotes,
  eventRowSpeech,
  eventRowsOf,
  eventStripCellsOf,
  eventTimeText,
  growsFasterThanUsers,
  growthFormatOf,
  growthOf,
  growthShare,
  guidesPerUsersRatio,
  usersRatioOf,
} from './eventTimeByUsers.ts'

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

const rows = eventRowsOf(sweep, technologies)
const columns = eventColumnsOf(sweep)

function spread(median: number): Spread {
  return { median, min: median, max: median }
}

function rowOf(technology: string) {
  const row = rows.find((candidate) => candidate.technology === technology)
  if (row === undefined) throw new Error(`no row for ${technology}`)
  return row
}

describe('event time by user count', () => {
  it('grows each library by the ratio of its medians at the last and first user count', () => {
    const format = growthFormatOf(sweep)
    expect(
      rows.map(({ technology, growth }) => [technology, growth === null ? null : format(growth)]),
    ).toEqual([
      ['reatom', '×4.86'],
      ['redux', '×4.84'],
      ['jotai', '×5.59'],
      ['nanostores', '×4.64'],
      ['zustand', '×9.15'],
      ['xstate', '×6.53'],
      ['tanstack-query', '×11.51'],
    ])
  })

  it('has no growth without a reading at both ends or with a zero first time', () => {
    expect(growthOf([null, spread(1), spread(4)])).toBeNull()
    expect(growthOf([spread(1), spread(2), null])).toBeNull()
    expect(growthOf([spread(0), spread(1), spread(2)])).toBeNull()
    expect(growthOf([spread(2)])).toBeNull()
    expect(growthOf([spread(2), null, spread(5)])).toBe(2.5)
  })

  it('compares growth with the growth of the users', () => {
    expect(usersRatioOf(userCounts)).toBe(16)
    expect(usersRatioOf([400])).toBeNull()
    expect(growthShare(8, 16)).toBe(0.5)
    expect(growthShare(20, 16)).toBe(1)
    expect(growthShare(null, 16)).toBeNull()
    expect(growthShare(8, null)).toBeNull()
    expect(growsFasterThanUsers(16, 16)).toBe(false)
    expect(growsFasterThanUsers(16.5, 16)).toBe(true)
    expect(growsFasterThanUsers(null, 16)).toBe(false)
    expect(rows.some((row) => growsFasterThanUsers(row.growth, 16))).toBe(false)
  })

  it('prints the 400-user column with the digits of the Key metrics event time at scale 1', () => {
    const { resultsByScale } = passScenarioLike({ userCount: 400, cpuSlowdown: 1 })
    const grid = buildStatsByScale(resultsByScale, technologies)
    const keyColumn = chartColumns(
      grid.rows.map((row) => ({
        points: row.byScale.map((stats) => stats?.boardEventTimeMs ?? null),
      })),
      'ms',
      grid.scales.length,
    )(grid.scales.indexOf(1))
    const keyTexts = grid.rows.map((row) => {
      const time = row.byScale[grid.scales.indexOf(1)]?.boardEventTimeMs ?? null
      return time === null ? null : keyColumn.value(time.median)
    })
    expect(rows.map((row) => eventTimeText(row, 1, columns))).toEqual(keyTexts)
    expect(keyTexts).toEqual([
      '0.72 ms',
      '2.31 ms',
      '0.89 ms',
      '0.61 ms',
      '1.27 ms',
      '1.12 ms',
      '2.34 ms',
    ])
  })

  it('takes columns from the whole pass', () => {
    const [shown] = eventRowsOf(sweep, ['reatom'])
    if (shown === undefined) throw new Error('no reatom row')
    expect(userCounts.map((_, index) => eventTimeText(shown, index, columns))).toEqual([
      '0.43 ms',
      '0.72 ms',
      '2.1 ms',
    ])
  })

  it('spans the times of the whole pass with an axis that doubles', () => {
    const axis = eventAxisOf(sweep)
    expect([axis.startText, axis.endText, axis.factorText]).toEqual(['0.25', '16 ms', '×2'])
    expect(axis.guides.map(({ lines }) => lines)).toEqual([['0.5'], ['1'], ['2'], ['4'], ['8 ms']])
    expect(guidesPerUsersRatio(16, axis)).toBe(4)
  })

  it('draws a line as long as its growth, wherever it stands', () => {
    const axis = eventAxisOf(sweep)
    for (const row of rows) {
      const path = stripPathOf(eventStripCellsOf(row, userCounts, columns, axis))
      if (path === null || row.growth === null) throw new Error(`no path for ${row.technology}`)
      const doublings = (path.highestShare - path.lowestShare) * 6
      expect(2 ** doublings).toBeCloseTo(row.growth, 9)
    }
  })

  it('labels the marks with the digits of their columns', () => {
    const cells = eventStripCellsOf(rowOf('reatom'), userCounts, columns, eventAxisOf(sweep))
    expect(stripLabelsOf(cells).map(({ text }) => text)).toEqual(['0.43', '0.72', '2.1 ms'])
  })

  it('speaks the growth and every time', () => {
    const format = growthFormatOf(sweep)
    expect(eventRowSpeech(rowOf('reatom'), userCounts, columns, format, 16)).toBe(
      `growth ×4.86 from 100 to 1,600${nbsp}users; 0.43 ms at 100${nbsp}users, 0.72 ms at 400${nbsp}users and 2.1 ms at 1,600${nbsp}users`,
    )
  })

  it('notes a missing reading, and the growth it costs at an end', () => {
    const reatom = rowOf('reatom')
    const withoutFirst: EventRow = { ...reatom, times: [null, ...reatom.times.slice(1)] }
    const withoutMiddle: EventRow = {
      ...reatom,
      technology: 'zustand',
      times: [reatom.times[0] ?? null, null, reatom.times[2] ?? null],
    }
    expect(eventNotes([withoutFirst, withoutMiddle], userCounts, nameOf)).toEqual([
      `No event time reading for Reatom at 100${nbsp}users, so no growth.`,
      `No event time reading for Zustand at 400${nbsp}users.`,
    ])
    expect(eventTimeText(withoutFirst, 0, columns)).toBe('no reading')
    expect(eventTimeText({ ...withoutFirst, hasRunAt: [false, true, true] }, 0, columns)).toBe(
      'no run',
    )
    expect(eventNotes(rows, userCounts, nameOf)).toEqual([])
  })
})
