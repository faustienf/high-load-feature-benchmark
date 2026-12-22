import { describe, expect, it } from 'vitest'
import { chartRoomOf } from './chartRoom.ts'

const published = [
  'Reatom',
  'Redux Toolkit',
  'Jotai',
  'Nano Stores',
  'Zustand',
  'XState',
  'TanStack Query',
]
const cardRemAt1280 = 527 / 16
const cardRemAt1070 = 480 / 16
const phoneRem = 291 / 16

describe('chartRoomOf', () => {
  it('names the published libraries under their groups on a desktop card', () => {
    expect(chartRoomOf(cardRemAt1280, published).hasGroupLabels).toBe(true)
    expect(chartRoomOf(cardRemAt1070, published).hasGroupLabels).toBe(false)
  })

  it.each([8, 9, 10])('leaves the names of %i libraries to the readout on that card', (count) => {
    const names = [...published, 'Reference (plain React)', 'MobX', 'Valtio'].slice(0, count)
    expect(chartRoomOf(cardRemAt1280, names).hasGroupLabels).toBe(false)
  })

  it('asks for more room when a name before another one is long', () => {
    expect(chartRoomOf(cardRemAt1280, published.toReversed()).hasGroupLabels).toBe(false)
  })

  it('leaves names to the readout on a phone, even for one library', () => {
    expect(chartRoomOf(phoneRem, ['Reatom'])).toEqual({ plotHeight: 208, hasGroupLabels: false })
  })

  it('takes the plot height from the card alone, so the charts of a row match', () => {
    expect(chartRoomOf(28, published).plotHeight).toBe(chartRoomOf(28, ['Reatom']).plotHeight)
  })
})
