import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SquareMark } from './DotStrip.tsx'

function markupOf(limit?: { share: number; isReached: boolean }) {
  return renderToStaticMarkup(
    <SquareMark share={0.39} isHollow={false} color="rebeccapurple" limit={limit} />,
  )
}

describe('a square mark beside a limit', () => {
  it('stays before the limit until the value reaches it', () => {
    const markup = markupOf({ share: 0.4, isReached: false })
    expect(markup).toContain('dot-square-before')
    expect(markup).not.toContain('dot-square-from')
    expect(markup).toContain('--dot-limit:40%')
  })

  it('starts at the limit once the value reaches it', () => {
    const markup = markupOf({ share: 0.4, isReached: true })
    expect(markup).toContain('dot-square-from')
    expect(markup).not.toContain('dot-square-before')
  })

  it('has no bound without a limit', () => {
    const markup = markupOf()
    expect(markup).not.toMatch(/dot-square-|--dot-limit/)
  })
})
