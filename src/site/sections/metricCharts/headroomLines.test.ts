import { describe, expect, it } from 'vitest'
import { headroomHowToRead, headroomLimitLines } from './headroomLines.ts'

describe('headroom lines', () => {
  it('keep the ×N labels on the chart', () => {
    expect(headroomLimitLines.lines.map((line) => [line.value, line.label])).toEqual([
      [33, 'room ×3'],
      [50, '×2'],
      [80, '×1.25'],
      [95, '~0'],
    ])
  })

  it('name the headroom bands under each line', () => {
    expect(headroomLimitLines.summary).toBe(
      'Headroom lines: up to 33% room for 3× the work, up to 50% room for 2×, up to 80% room for 1.25×, under 95% almost no room, from 95% no room; a point that lost events has no room at any load.',
    )
  })

  it('explain the lines with the band names', () => {
    expect(headroomHowToRead).toBe(
      'Each dashed headroom line is labeled with the room left under it: up to 33% load the main thread has room for 3× the work, up to 50% room for 2×, up to 80% room for 1.25×, and under 95% almost no room. From 95% a point has no room: events wait in a queue and UI latency grows. The headroom lines read load alone: a point that lost events has no room, whatever headroom line it sits under. Room for 3× does not prove the library would cope with a device 3× slower; that was not measured.',
    )
  })
})
