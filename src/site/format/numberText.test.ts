import { describe, expect, it } from 'vitest'
import { fixedRatioText, lostText, percentText, ratioFormatter, readsAsOne } from './numberText.ts'

function ratioColumn(ratios: readonly number[]) {
  const format = ratioFormatter(ratios)
  return ratios.map(format)
}

describe('ratioFormatter', () => {
  it('prints every ratio of a column with two decimals, trailing zeros kept', () => {
    expect(ratioColumn([1, 1.12, 2.8, 1.5])).toEqual(['×1.00', '×1.12', '×2.80', '×1.50'])
  })

  it('keeps one format when a column mixes ratios below and above ten', () => {
    expect(ratioColumn([2.72, 2.17, 10.64, 161.05])).toEqual([
      '×2.72',
      '×2.17',
      '×10.64',
      '×161.05',
    ])
  })

  it('adds decimals to the whole column only when two would read a ratio as ×1', () => {
    expect(ratioColumn([1.003, 1.12])).toEqual(['×1.003', '×1.120'])
  })

  it('drops the decimals only when every ratio of the column reaches ten', () => {
    expect(ratioColumn([12, 161.05])).toEqual(['×12', '×161'])
    expect(fixedRatioText(12)).toBe('×12')
  })

  it('ignores missing ratios when it picks the digits', () => {
    expect(ratioFormatter([null, 2.5, undefined, Number.NaN])(2.5)).toBe('×2.50')
  })
})

describe('readsAsOne', () => {
  it('flags the ratios that print as ×1.00 at two decimals, rounding ties as printed', () => {
    expect([1, 1.003, 0.996, 199 / 200].map(readsAsOne)).toEqual([true, true, true, true])
    expect([201 / 200, 1.006, 0.994, 2].map(readsAsOne)).toEqual([false, false, false, false])
    expect(fixedRatioText(201 / 200)).toBe('×1.01')
  })

  it('agrees with the formatter, which adds decimals only to a ratio that reads as one', () => {
    for (const ratio of [1.003, 0.996, 199 / 200, 201 / 200, 1.006, 0.994]) {
      const hasMoreDecimals = fixedRatioText(ratio).length > '×1.00'.length
      expect([ratio, hasMoreDecimals]).toEqual([ratio, readsAsOne(ratio)])
    }
  })
})

describe('lost and delivered shares', () => {
  it('never prints a lost share as 0%, and keeps it next to the delivered share', () => {
    expect(lostText(0.04)).toBe('<0.1%')
    expect(percentText(99.96)).toBe('99.9%')
    expect(lostText(0.46)).toBe('0.5%')
    expect(lostText(18.2)).toBe('18%')
    expect(lostText(0)).toBe('0%')
  })
})
