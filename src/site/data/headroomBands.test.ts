import { describe, expect, it } from 'vitest'
import { bandRooms } from './headroomBands.ts'

describe('headroom bands', () => {
  it('names the room each load band leaves', () => {
    expect(bandRooms).toEqual({
      large: 'room for 3×',
      medium: 'room for 2×',
      small: 'room for 1.25×',
      minimal: 'almost no room',
      saturated: 'no room',
    })
  })
})
