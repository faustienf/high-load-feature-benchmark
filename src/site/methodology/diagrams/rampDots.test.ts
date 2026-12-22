import { describe, expect, test } from 'vitest'
import { eventsPerSecondAt } from '../facts/scheduleFacts.ts'
import { dotColumnOf, dotPath, dotRows } from './rampDots.ts'

const eventsPerDot = 25

describe('ramp dots', () => {
  test.each([1, 2, 3, 4])('stacks every second of scale %i to its total', (scale) => {
    for (const second of eventsPerSecondAt(scale)) {
      const column = dotColumnOf(second, eventsPerDot)
      expect(column.feature.from).toBe(0)
      expect(column.board.from).toBe(column.feature.to)
      expect(column.score.from).toBe(column.board.to)
      expect(column.score.to).toBe(Math.round(second.total / eventsPerDot))
      expect(column.score.to).toBeLessThanOrEqual(dotRows)
    }
  })

  test('keeps a dot for a group too small to round to one', () => {
    const column = dotColumnOf(
      { second: 0, score: 300, board: 3, feature: 0, total: 303 },
      eventsPerDot,
    )
    expect(column.feature).toEqual({ from: 0, to: 0 })
    expect(column.board).toEqual({ from: 0, to: 1 })
    expect(column.score).toEqual({ from: 1, to: 12 })
  })

  test('draws each second as its own columns and skips empty spans', () => {
    const path = dotPath([{ from: 0, to: 2 }, null, { from: 3, to: 3 }, { from: 1, to: 2 }], 2)
    expect(path.match(/M[\d.]+/g)).toEqual(['M0.5', 'M1.5', 'M6.5', 'M7.5'])
  })
})
