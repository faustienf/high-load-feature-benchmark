import { describe, expect, it } from 'vitest'
import type { StripLabelSize } from './stripLabels.ts'
import { stripLabelLefts } from './stripLabels.ts'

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

  it('places no label on an empty strip', () => {
    expect(stripLabelLefts([])).toEqual([])
  })
})
