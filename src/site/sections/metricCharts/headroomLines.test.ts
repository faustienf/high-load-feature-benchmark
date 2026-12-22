import { describe, expect, it } from 'vitest'
import {
  headroomLimitLines,
  headroomLineReading,
  headroomLinesLimit,
  largestRoomFormula,
} from './headroomLines.ts'

describe('headroom lines', () => {
  it('print the load and the room left under it on the chart', () => {
    expect(headroomLimitLines.lines.map((line) => [line.value, line.label])).toEqual([
      [33, '33% ×3'],
      [50, '50% ×2'],
      [80, '80% ×1.25'],
      [95, '95% ×1'],
    ])
  })

  it('name the headroom bands under each line', () => {
    expect(headroomLimitLines.summary).toBe(
      'Headroom lines: room ×3 up to 33% load, room ×2 up to 50%, room ×1.25 up to 80%, almost no room under 95%, no room from 95%; with lost events, no room at any load.',
    )
  })

  it('explain the first line with its room formula', () => {
    expect(largestRoomFormula.replaceAll('\u00a0', ' ')).toBe('room ×3 ≈ 100% ÷ 33%')
    expect(headroomLineReading).toBe(
      'Under this line the work could grow ×3 or more before the main thread is full. From 95% there is no room: events wait in a queue and UI latency grows.',
    )
  })

  it('state what the lines leave out', () => {
    expect(headroomLinesLimit).toBe(
      'The headroom lines read load alone: with lost events there is no room at any load. Room ×3 is not a promise for a ×3 slower device; that was not measured.',
    )
  })
})
