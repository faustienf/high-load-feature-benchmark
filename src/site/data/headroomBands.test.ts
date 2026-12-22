import { describe, expect, it } from 'vitest'
import { headroomLoadLimits } from '../../analysis/headroom.ts'
import { bandRooms, roomFormulaText, roomRuleText } from './headroomBands.ts'

describe('headroom bands', () => {
  it('names the room each load band leaves as a ratio', () => {
    expect(bandRooms).toEqual({
      large: 'room ×3',
      medium: 'room ×2',
      small: 'room ×1.25',
      minimal: 'almost no room',
      saturated: 'no room',
    })
  })

  it('works out the room under a line, exact or rounded to a quarter, breaking only before the sign', () => {
    expect(roomRuleText).toBe('room ×n ≈ 100% ÷ line')
    expect(roomFormulaText(headroomLoadLimits.large)).toBe(
      'room\u00a0×3 ≈\u00a0100%\u00a0÷\u00a033%',
    )
    expect(roomFormulaText(headroomLoadLimits.medium)).toBe(
      'room\u00a0×2 =\u00a0100%\u00a0÷\u00a050%',
    )
    expect(roomFormulaText(headroomLoadLimits.small)).toBe(
      'room\u00a0×1.25 =\u00a0100%\u00a0÷\u00a080%',
    )
  })
})
