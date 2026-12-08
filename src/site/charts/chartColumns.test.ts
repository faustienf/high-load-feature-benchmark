import { describe, expect, it } from 'vitest'
import type { Spread } from '../../analysis/spread.ts'
import { chartColumns, listsCategoriesAsRows } from './chartColumns.ts'

const exact = (value: number): Spread => ({ median: value, min: value, max: value })

function textsAt(columns: ReturnType<typeof chartColumns>, points: readonly Spread[][]) {
  return points.map((row) => row.map((point, index) => columns(index).value(point.median)))
}

describe('chartColumns', () => {
  it('prints a percent chart with one format across every library and point', () => {
    const points = [
      [exact(78.6), exact(17.1)],
      [exact(16.1), exact(99.4)],
    ]
    const columns = chartColumns(
      points.map((row) => ({ points: row })),
      '%',
      2,
    )
    expect(textsAt(columns, points)).toEqual([
      ['78.6%', '17.1%'],
      ['16.1%', '99.4%'],
    ])
  })

  it('takes a shared format from every library of the pass, so a hidden one keeps it', () => {
    const shown = [{ points: [exact(17.6), exact(18.2)] }]
    const hidden = { points: [exact(99.4), exact(40)] }
    expect(chartColumns([...shown, hidden], '%', 2)(0).value(17.6)).toBe('17.6%')
    expect(chartColumns(shown, '%', 2)(0).value(17.6)).toBe('18%')
  })

  it('takes the format of each point of a time chart from every library of the pass', () => {
    const fast = { points: [exact(51.2), exact(7319)] }
    const slow = { points: [exact(140), exact(980)] }
    const columns = chartColumns([fast, slow], 'ms', 2)
    expect([columns(0).value(51.2), columns(1).value(7319)]).toEqual(['51 ms', '7,319 ms'])
    const alone = chartColumns([fast], 'ms', 2)
    expect([alone(0).value(51.2), alone(1).value(7319)]).toEqual(['51.2 ms', '7.3 s'])
  })

  it('shares one format across points when the table lists the points as rows', () => {
    const pointCount = 8
    const fast = Array.from({ length: pointCount }, (_, index) => exact(0.25 + index / 100))
    const slow = Array.from({ length: pointCount }, (_, index) => exact(12 + index))
    const columns = chartColumns([{ points: fast }, { points: slow }], 'ms', pointCount)
    expect(listsCategoriesAsRows(pointCount)).toBe(true)
    expect(columns(0)).toBe(columns(pointCount - 1))
    expect(columns(0).value(0.25)).toBe('0.3 ms')
    expect(columns(pointCount - 1).value(19)).toBe('19.0 ms')
  })

  it('keeps one format per point for a time chart with few points', () => {
    const columns = chartColumns(
      [{ points: [exact(0.43), exact(2.09)] }, { points: [exact(0.99), exact(11.39)] }],
      'ms',
      2,
    )
    expect(listsCategoriesAsRows(2)).toBe(false)
    expect([columns(0).value(0.43), columns(1).value(2.09), columns(1).value(11.39)]).toEqual([
      '0.43 ms',
      '2.1 ms',
      '11.4 ms',
    ])
  })
})
