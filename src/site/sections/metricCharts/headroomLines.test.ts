import { describe, expect, it } from 'vitest'
import { headroomHowToRead, headroomLimitLines } from './headroomLines.ts'

describe('headroom lines', () => {
  it('keep the ×N labels on the chart', () => {
    expect(headroomLimitLines.lines.map((line) => [line.value, line.label])).toEqual([
      [33, 'room ×3'],
      [50, '×2'],
      [80, '×1.25'],
      [95, '×1'],
    ])
  })

  it('name the headroom bands under each line', () => {
    expect(headroomLimitLines.summary).toBe(
      'Headroom lines: room ×3 up to 33% load, room ×2 up to 50%, room ×1.25 up to 80%, almost no room under 95%, no room from 95%; a point that lost events has no room at any load.',
    )
  })

  it('explain the lines with the band names', () => {
    expect(headroomHowToRead).toBe(
      'Each dashed headroom line is labeled with the room left under it, room ×n ≈ 100% ÷ line: room ×3 up to 33% load, room ×2 up to 50%, room ×1.25 up to 80% and almost no room under 95%. From 95% a point has no room: events wait in a queue and UI latency grows. The headroom lines read load alone: a point that lost events has no room, whatever headroom line it sits under. Room ×3 does not prove the library would cope with a ×3 slower device; that was not measured.',
    )
  })
})
