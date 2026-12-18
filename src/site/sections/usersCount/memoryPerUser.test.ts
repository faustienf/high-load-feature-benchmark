import { describe, expect, it } from 'vitest'
import { passScenarioLike, technologies } from '../../../analysis/testing/goldenCases.ts'
import { buildUserCountSweep } from '../../../analysis/userCountSweep.ts'
import { buildPalette } from '../../palette/palette.ts'
import { memoryAxisOf, memoryAxisText, memoryFormatOf } from '../internals/memoryAfterMount.ts'
import type { PerUserRow } from './memoryPerUser.ts'
import {
  largestKilobytesPerUserOf,
  perUserFormatOf,
  perUserNotes,
  perUserRowsOf,
  perUserSpeech,
  perUserValue,
} from './memoryPerUser.ts'
import { sweepGridOf } from './userCountGrid.ts'

const nbsp = '\u00a0'
const palette = buildPalette(technologies)
const nameOf = (technology: string) => palette.of(technology).label

const grid = sweepGridOf(
  buildUserCountSweep(
    [100, 400, 1600].map((userCount) => ({
      userCount,
      results: passScenarioLike({ userCount, cpuSlowdown: 1 }).resultsByScale,
    })),
    technologies,
  ),
)

const rows = perUserRowsOf(grid, technologies)
const format = perUserFormatOf(grid)

function rowOf(technology: string) {
  const row = rows.find((candidate) => candidate.technology === technology)
  if (row === undefined) throw new Error(`no row for ${technology}`)
  return row
}

describe('memory per user', () => {
  it('fits KB per user by least squares over the user counts', () => {
    expect(rows.map((row) => [row.technology, perUserValue(row, format).text])).toEqual([
      ['reatom', '9.5 KB'],
      ['redux', '3.8 KB'],
      ['jotai', '6.3 KB'],
      ['nanostores', '9.9 KB'],
      ['zustand', '3.3 KB'],
      ['xstate', '3.9 KB'],
      ['tanstack-query', '10.3 KB'],
    ])
  })

  it('draws every MB bar on one round axis of the pass', () => {
    expect(memoryAxisText(memoryAxisOf(grid))).toBe('40 MB')
    expect(format.text(largestKilobytesPerUserOf(grid))).toBe('10.3 KB')
  })

  it('has no figure with one reading and says why', () => {
    const reatom = rowOf('reatom')
    const oneReading: PerUserRow = {
      ...reatom,
      readings: reatom.readings.slice(0, 1),
      kilobytesPerUser: null,
    }
    expect(perUserValue(oneReading, format)).toEqual({ text: '–', isMissing: true })
    expect(perUserValue({ ...oneReading, readings: [] }, format)).toEqual({
      text: 'no reading',
      isMissing: true,
    })
    expect(perUserNotes([oneReading], grid, nameOf, ['reatom'])).toEqual([
      'Reatom has a reading at one user count only: no figure per user.',
    ])
    expect(perUserNotes(rows, grid, nameOf, technologies)).toEqual([])
  })

  it('keeps every format and bar scale under the filter', () => {
    const [shown] = perUserRowsOf(grid, ['xstate'])
    if (shown === undefined) throw new Error('no xstate row')
    expect(perUserValue(shown, perUserFormatOf(grid)).text).toBe('3.9 KB')
    expect(largestKilobytesPerUserOf(grid)).toBe(
      Math.max(...rows.map(({ kilobytesPerUser }) => kilobytesPerUser ?? 0)),
    )
  })

  it('speaks the figure and every MB on a card', () => {
    expect(perUserSpeech(rowOf('reatom'), format, memoryFormatOf(grid).megabytes)).toBe(
      `9.5 KB per user; after mount: 14.7 MB at 100${nbsp}users, 17.6 MB at 400${nbsp}users and 28.7 MB at 1,600${nbsp}users`,
    )
  })
})
