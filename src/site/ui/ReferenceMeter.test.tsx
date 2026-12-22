import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { ReferenceMeter } from './ReferenceMeter.tsx'

function layerWidthsOf(share: number, referenceShare: number) {
  const markup = renderToStaticMarkup(
    <ReferenceMeter share={share} referenceShare={referenceShare} className="h-2" />,
  )
  return Array.from(markup.matchAll(/--meter-value:([^;"]+)/g), ([, width]) => width)
}

it('ends the gray layer at the reference when there are extra recomputes', () => {
  expect(layerWidthsOf(0.75, 0.5)).toEqual(['max(75%, 50% + var(--meter-pitch, 0.5rem))', '50%'])
})

it('covers a bar equal to the reference with the gray layer', () => {
  expect(layerWidthsOf(0.5, 0.5)).toEqual(['50%', '50%'])
})

it('keeps the gap before the tick of a bar below the reference', () => {
  const [value, gray] = layerWidthsOf(0.45, 0.47)
  expect(value).toBe('max(0%, min(45%, 47% - var(--meter-pitch, 0.5rem)))')
  expect(gray).toBe(value)
})
