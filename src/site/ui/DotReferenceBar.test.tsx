import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { DotReferenceBar } from './DotReferenceBar.tsx'

function partsOf(share: number, referenceShare: number) {
  const markup = renderToStaticMarkup(
    <DotReferenceBar share={share} referenceShare={referenceShare} color="rebeccapurple" />,
  )
  return {
    gray: markup.includes('dot-below'),
    color: markup.includes('dot-above') && markup.includes('rebeccapurple'),
    keepsDotPastTick: markup.includes('--dot-kept'),
    keepsGapBeforeTick: markup.includes('--dot-short'),
    tick: markup.includes('dot-column'),
  }
}

describe('a dot bar with a reference', () => {
  it('takes the library color past the tick and keeps a dot there', () => {
    expect(partsOf(1, 0.999)).toEqual({
      gray: true,
      color: true,
      keepsDotPastTick: true,
      keepsGapBeforeTick: false,
      tick: true,
    })
  })

  it('fills up to the tick at the reference and keeps a gap under it', () => {
    const equal = {
      gray: true,
      color: false,
      keepsDotPastTick: false,
      keepsGapBeforeTick: false,
      tick: true,
    }
    expect(partsOf(0.5, 0.5)).toEqual(equal)
    expect(partsOf(0.499, 0.5)).toEqual({ ...equal, keepsGapBeforeTick: true })
  })

  it('draws the tick alone when nothing was recomputed', () => {
    expect(partsOf(0, 0.5)).toEqual({
      gray: false,
      color: false,
      keepsDotPastTick: false,
      keepsGapBeforeTick: true,
      tick: true,
    })
  })
})
