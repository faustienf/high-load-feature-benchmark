import { describe, expect, it } from 'vitest'
import type { StripLabelSize } from './stripLabels.ts'
import { stripLabelFontSize, stripLabelLefts } from './stripLabels.ts'

const chPx = 8.4

function resolvedPx(css: string, stripPx: number): number {
  const expression = css
    .replaceAll(/([\d.]+)%/g, (_, value: string) => String((Number(value) / 100) * stripPx))
    .replaceAll(/([\d.]+)ch/g, (_, value: string) => String(Number(value) * chPx))
    .replaceAll('0px', '0')
    .replaceAll(/\b(min|max)\(/g, 'Math.$1(')
  return Number(new Function(`return ${expression}`)())
}

function spansOf(labels: readonly StripLabelSize[], stripPx: number) {
  return stripLabelLefts(labels).map((css, index) => {
    const left = resolvedPx(css, stripPx)
    return { left, right: left + (labels[index]?.ch ?? 0) * chPx }
  })
}

function labelsAt(...percents: readonly number[]): StripLabelSize[] {
  return percents.map((percent, index) => ({
    share: percent / 100,
    ch: index === percents.length - 1 ? 5 : 4,
  }))
}

const loads = [
  [12.8, 17.6, 51.6],
  [62.9, 79.2, 97],
  [27, 51.7, 99.8],
  [1, 2, 3],
  [10, 10, 10],
  [97, 98, 99.9],
]

describe('labels on a strip', () => {
  it('centers every label on its mark where there is room', () => {
    const labels = labelsAt(12.8, 17.6, 51.6)
    const centers = spansOf(labels, 950).map(({ left, right }) => (left + right) / 2)
    expect(centers).toEqual(labels.map(({ share }) => expect.closeTo(share * 950, 6)))
  })

  it.each([280, 300, 700, 950])('keeps labels apart and inside a strip of %i px', (stripPx) => {
    for (const percents of loads) {
      const spans = spansOf(labelsAt(...percents), stripPx)
      expect(spans[0]?.left).toBeGreaterThanOrEqual(-1e-6)
      expect(spans.at(-1)?.right).toBeLessThanOrEqual(stripPx + 1e-6)
      for (const [index, span] of spans.entries()) {
        const next = spans[index + 1]
        if (next !== undefined) expect(next.left - span.right).toBeGreaterThanOrEqual(chPx - 1e-6)
      }
    }
  })

  it('shares the shift between two close labels', () => {
    const [first, second] = spansOf(labelsAt(12.8, 17.6, 51.6), 300)
    const middle = ((12.8 + 17.6) / 200) * 300
    expect(middle - (first?.right ?? 0)).toBeCloseTo((second?.left ?? 0) - middle, 6)
  })

  it('shrinks the labels only when they are wider than the strip', () => {
    const labels = [4, 4, 4, 7].map((ch, index) => ({ share: index / 4, ch }))
    const [, cqi] = /^min\(0\.6875rem, ([\d.]+)cqi\)$/.exec(stripLabelFontSize(labels)) ?? []
    const fontPxOn = (stripPx: number, remPx: number) =>
      Math.min(0.6875 * remPx, (Number(cqi) * stripPx) / 100)
    expect(fontPxOn(328, 16)).toBe(11)
    const shrunkPx = fontPxOn(246, 32)
    expect(shrunkPx).toBeLessThan(22)
    expect(shrunkPx * 0.602 * (4 + 4 + 4 + 7 + 3)).toBeLessThanOrEqual(246)
  })

  it('places no label on an empty strip', () => {
    expect(stripLabelLefts([])).toEqual([])
  })
})
