import { describe, expect, it } from 'vitest'
import { passScenarioLike, technologies } from '../../../analysis/testing/goldenCases.ts'
import { recomputeTotalsOf } from '../../../analysis/workPerEvent.ts'
import { fixedRatioText, ratioFormatter } from '../../format/numberText.ts'
import { detailsColumnsAt } from '../blocks/scaleDetails.ts'
import { totalsView } from './totalsMetrics.ts'
import {
  extraPerEventText,
  relationText,
  relationToReference,
  totalRatioFormatOf,
} from './workText.ts'

function textOf(actual: number, reference: number) {
  return relationText(relationToReference(actual, reference), fixedRatioText)
}

describe('relationToReference', () => {
  it('reads an equal count as equal', () => {
    expect(textOf(34005, 34005)).toBe('equal')
  })

  it('prints every other count as a ratio with two decimals, trailing zeros kept', () => {
    expect(textOf(38175, 34005)).toBe('×1.12')
    expect(textOf(90, 100)).toBe('×0.90')
    expect(textOf(150, 100)).toBe('×1.50')
    expect(textOf(95788, 34005)).toBe('×2.82')
  })

  it('adds decimals only when two decimals would read as equal', () => {
    expect(textOf(1003, 1000)).toBe('×1.003')
  })

  it('prints a ratio in the format of its column', () => {
    const column = ratioFormatter([12, 1.5])
    expect(relationText(relationToReference(1200, 100), column)).toBe('×12.00')
    expect(relationText(relationToReference(1200, 100), fixedRatioText)).toBe('×12')
  })

  it('marks a multiple from one and a half times the reference', () => {
    expect(relationToReference(149, 100)).toMatchObject({ isMultiple: false })
    expect(relationToReference(150, 100)).toMatchObject({ isMultiple: true })
  })

  it('says so when there is no reference to compare with', () => {
    expect(relationToReference(5, 0)).toEqual({ kind: 'noReference' })
  })
})

describe('extraPerEventText', () => {
  it('keeps two decimals in every column', () => {
    expect(extraPerEventText(0.4616)).toBe('+0.46')
    expect(extraPerEventText(6.8146)).toBe('+6.81')
    expect(extraPerEventText(-0.05)).toBe('-0.05')
  })

  it('prints no sign for no extra work and a dash without board events', () => {
    expect(extraPerEventText(0)).toBe('0')
    expect(extraPerEventText(null)).toBe('—')
  })
})

describe('the total against the reference', () => {
  const columns = detailsColumnsAt(
    passScenarioLike({ userCount: 400, cpuSlowdown: 1 }).resultsByScale,
    1,
    technologies,
  )

  it('prints the same ratio text in Work per event and in Totals', () => {
    const { metrics, reader } = totalsView(columns)
    const ratioMetric = metrics.find((metric) => metric.id === 'recomputeRatio')
    if (ratioMetric === undefined) throw new Error('no recompute ratio in Totals')
    const ratioText = totalRatioFormatOf(columns)
    const pairs = columns.flatMap((column) => {
      const totals = recomputeTotalsOf(column.summary)
      const relation = relationToReference(totals.actual, totals.reference)
      if (relation.kind !== 'ratio') return []
      return [[relationText(relation, ratioText), reader(ratioMetric, column).text]]
    })
    expect(pairs.map(([work]) => work)).toEqual(['×1.12', '×1.12', '×2.82', '×2.13', '×1.97'])
    for (const [work, totals] of pairs) expect(totals).toBe(work)
  })
})
