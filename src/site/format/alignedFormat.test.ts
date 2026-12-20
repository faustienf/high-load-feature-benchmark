import { describe, expect, it } from 'vitest'
import {
  alignedColumn,
  alignedFormatter,
  fixedNumber,
  formatFixed,
  withColumnUnit,
} from './alignedFormat.ts'

function column(values: readonly (number | null)[], unit: Parameters<typeof alignedFormatter>[1]) {
  const format = alignedFormatter(values, unit)
  return values.flatMap((value) => (value === null ? [] : [format(value)]))
}

describe('alignedFormatter', () => {
  it('prints every value of a column with the same decimals, trailing zeros kept', () => {
    expect(column([0.8, 0.73, 6.27], 'ms')).toEqual(['0.80 ms', '0.73 ms', '6.27 ms'])
    expect(column([12, 45.67, null], 'ms')).toEqual(['12.0 ms', '45.7 ms'])
    expect(column([120, 450.4], 'ms')).toEqual(['120 ms', '450 ms'])
  })

  it('adds decimals rather than print a small value as zero', () => {
    expect(column([0.04, 12], 'ms')).toEqual(['0.04 ms', '12.00 ms'])
    expect(column([0.3, 140], 'MB')).toEqual(['0.3 MB', '140.0 MB'])
  })

  it('switches a column to seconds only when every value reaches a second', () => {
    expect(column([1200, 3450], 'ms')).toEqual(['1.2 s', '3.5 s'])
    expect(column([980, 1200], 'ms')).toEqual(['980 ms', '1,200 ms'])
  })

  it('gives a percent column a tenth when one value is just below 100%, never rounding it up', () => {
    expect(column([45.6, 100], '%')).toEqual(['46%', '100%'])
    expect(column([99.96, 31.2], '%')).toEqual(['99.9%', '31.2%'])
  })

  it('prints a column of whole numbers without invented decimals', () => {
    expect(column([7, 13, 4], 'ms')).toEqual(['7 ms', '13 ms', '4 ms'])
    expect(column([5, 5.5], 'ms')).toEqual(['5.00 ms', '5.50 ms'])
    expect(column([1, 2], '×')).toEqual(['×1.0', '×2.0'])
  })

  it('prints ratios and counts in their own style', () => {
    expect(column([1, 1.26, 3], '×')).toEqual(['×1.0', '×1.3', '×3.0'])
    expect(column([12, 1500.4], 'count')).toEqual(['12', '1,500'])
  })

  it('signs values on request and falls back to plain digits without values', () => {
    const signed = alignedFormatter([0.12, -0.4, 0], 'ms', { isSigned: true })
    expect([0.12, -0.4, 0].map(signed)).toEqual(['+0.12 ms', '-0.40 ms', '0.00 ms'])
    expect(alignedFormatter([], 'ms')(5)).toBe('5.00 ms')
  })
})

describe('alignedColumn spreads', () => {
  function spreadOf(values: readonly number[], unit: Parameters<typeof alignedColumn>[1]) {
    const [median = 0] = values
    const spread = { median, min: Math.min(...values), max: Math.max(...values) }
    return alignedColumn([spread], unit).spread(spread.median, spread.min, spread.max)
  }

  it('prints a range in the unit and decimals of its column', () => {
    expect(spreadOf([0.6, 0.52, 0.68], 'ms')).toEqual({ value: '0.60 ms', range: '0.52–0.68 ms' })
    expect(spreadOf([50.2, 46.1, 52.4], '%')).toEqual({ value: '50%', range: '46–52%' })
    expect(spreadOf([1.3, 1, 1.5], '×')).toEqual({ value: '×1.3', range: '×1.0–1.5' })
    expect(spreadOf([1500, 1200, 2000], 'ms')).toEqual({ value: '1.5 s', range: '1.2–2.0 s' })
  })

  it('keeps the median and its range at the same precision', () => {
    const column = alignedColumn([2.1, 1.98, 2.14, 11.4, 10.5, 11.7], 'ms')
    expect(column.spread(2.1, 1.98, 2.14)).toEqual({ value: '2.1 ms', range: '2.0–2.1 ms' })
  })

  it('stays in milliseconds when part of the column is below a second', () => {
    const column = alignedColumn([1170, 1100, 1200, 980], 'ms')
    expect(column.spread(1170, 1100, 1200)).toEqual({
      value: '1,170 ms',
      range: '1,100–1,200 ms',
    })
  })

  it('adds decimals rather than print a spread as one value', () => {
    expect(spreadOf([1030, 1021, 1039], 'ms')).toEqual({ value: '1.03 s', range: '1.02–1.04 s' })
    expect(spreadOf([99.2, 99, 99.3], '%')).toEqual({ value: '99.2%', range: '99.0–99.3%' })
  })
})

describe('alignedColumn decimals per column', () => {
  const spread = (median: number, min: number, max: number) => ({ median, min, max })

  it('prints every median and range of a column at the decimals its closest range needs', () => {
    const column = alignedColumn(
      [spread(98.8, 98.6, 98.9), spread(20, 18, 22), spread(30, 30, 30)],
      '%',
    )
    expect(column.spread(98.8, 98.6, 98.9)).toEqual({ value: '98.8%', range: '98.6–98.9%' })
    expect(column.spread(20, 18, 22)).toEqual({ value: '20.0%', range: '18.0–22.0%' })
    expect(column.spread(30, 30, 30)).toEqual({ value: '30.0%', range: null })
    expect(column.value(25)).toBe('25.0%')
  })

  it('never lets a lower median read higher than its neighbour', () => {
    const loads = [spread(99, 98.9, 99), spread(98.9, 98.7, 99), spread(98.5, 98, 98.9)]
    const column = alignedColumn(loads, '%')
    expect(loads.map(({ median }) => column.value(median))).toEqual(['99.0%', '98.9%', '98.5%'])
  })

  it('keeps seconds of a column at one precision', () => {
    const latencies = [
      spread(30908, 30500, 31200),
      spread(19300, 19300, 19300),
      spread(27000, 26950, 27020),
    ]
    const column = alignedColumn(latencies, 'ms')
    expect(latencies.map(({ median, min, max }) => column.spread(median, min, max))).toEqual([
      { value: '30.91 s', range: '30.50–31.20 s' },
      { value: '19.30 s', range: null },
      { value: '27.00 s', range: '26.95–27.02 s' },
    ])
  })

  it('leaves out a range whose ends cannot be told apart instead of raising the whole column', () => {
    const column = alignedColumn([spread(12, 11, 13), spread(5, 5, 5.000001)], 'ms')
    expect(column.spread(12, 11, 13)).toEqual({ value: '12.0 ms', range: '11.0–13.0 ms' })
    expect(column.spread(5, 5, 5.000001)).toEqual({ value: '5.0 ms', range: null })
  })

  it('raises a column by one decimal at most for a tight range', () => {
    const tight = spread(5, 4.99991, 4.99999)
    const column = alignedColumn([tight, spread(300, 200, 400), 12], 'ms')
    expect(column.spread(300, 200, 400)).toEqual({ value: '300 ms', range: '200–400 ms' })
    expect(column.spread(tight.median, tight.min, tight.max)).toEqual({
      value: '5 ms',
      range: null,
    })
    expect(column.value(12)).toBe('12 ms')
    const percents = alignedColumn([spread(49.52, 49.51, 49.54), spread(98.8, 98.6, 98.9)], '%')
    expect(percents.spread(98.8, 98.6, 98.9)).toEqual({ value: '98.8%', range: '98.6–98.9%' })
    expect(percents.spread(49.52, 49.51, 49.54)).toEqual({ value: '49.5%', range: null })
  })
})

describe('alignedColumn near 100%', () => {
  it('cuts a value just below 100% at the chosen decimals instead of padding it', () => {
    expect(
      alignedColumn([{ median: 99.15, min: 99.12, max: 99.18 }], '%').spread(99.15, 99.12, 99.18),
    ).toEqual({ value: '99.15%', range: '99.12–99.18%' })
  })

  it('never rounds a value just below 100% up to 100%', () => {
    const column = alignedColumn([{ median: 99.96, min: 99.95, max: 99.99 }], '%')
    expect(column.spread(99.96, 99.95, 99.99)).toEqual({ value: '99.96%', range: '99.95–99.99%' })
    expect(alignedFormatter([99.999, 100], '%')(99.999)).toBe('99.9%')
  })
})

describe('alignedColumn signed spreads', () => {
  it('signs the median and puts one sign in front of a range above zero', () => {
    const column = alignedColumn([{ median: 0.11, min: 0.1, max: 0.12 }], 'ms', { isSigned: true })
    expect(column.spread(0.11, 0.1, 0.12)).toEqual({ value: '+0.11 ms', range: '+0.10–0.12 ms' })
  })

  it('prints no range when both ends are the same value', () => {
    const column = alignedColumn([{ median: 0.32, min: 0.32, max: 0.32 }], 'MB', { isSigned: true })
    expect(column.spread(0.32, 0.32, 0.32)).toEqual({ value: '+0.3 MB', range: null })
  })

  it('signs both ends when the column goes below zero', () => {
    const column = alignedColumn([{ median: -0.05, min: -0.1, max: 0.02 }], 'ms', {
      isSigned: true,
    })
    expect(column.spread(-0.05, -0.1, 0.02)).toEqual({
      value: '-0.05 ms',
      range: '-0.10\u2009–\u2009+0.02 ms',
    })
  })
})

describe('fixed digits', () => {
  it('prints a number with exactly the digits asked for', () => {
    expect(fixedNumber(1, 2)).toBe('1.00')
    expect(fixedNumber(1234.5, 0)).toBe('1,235')
    expect(formatFixed(1.1, '×', 2)).toBe('×1.10')
    expect(formatFixed(33, '%', 0)).toBe('33%')
  })

  it('puts a unit after its number', () => {
    expect(withColumnUnit('10.6', 'KB')).toBe('10.6 KB')
    expect(withColumnUnit('17.6', 'MB')).toBe('17.6 MB')
  })
})
