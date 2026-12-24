import { describe, expect, it } from 'vitest'
import type { Spread } from '../../analysis/spread.ts'
import { chartColumns } from './chartColumns.ts'
import type { ChartPoints } from './chartColumns.ts'
import { shownColumns } from './shownValueText.ts'

function single(value: number): Spread {
  return { median: value, min: value, max: value }
}

function chartOf(...libraries: (readonly Spread[])[]): ChartPoints[] {
  return libraries.map((points) => ({ points }))
}

function shownOf(pass: readonly ChartPoints[], shown = pass) {
  return shownColumns(chartColumns(pass, 'ms', pass[0]?.points.length ?? 0), shown, 'ms')
}

function oneScale(values: readonly number[]) {
  return chartOf(...values.map((value) => [single(value)]))
}

function printed(values: readonly number[], shown = values) {
  return shown.map(shownOf(oneScale(values), oneScale(shown))(0).value)
}

describe('shownColumns', () => {
  it('prints seconds for a whole row as soon as one value is too long in ms', () => {
    expect(printed([421, 8075, 9029, 26_314])).toEqual(['421 ms', '8.1 s', '9.0 s', '26.3 s'])
  })

  it('keeps the readout format while every shown value fits', () => {
    expect(printed([541, 2716])).toEqual(['541 ms', '2,716 ms'])
    expect(printed([541, 26_314], [541])).toEqual(['541 ms'])
  })

  it('prints a longer value of a row that fits in seconds, and only that value', () => {
    const { value } = shownOf(oneScale([541, 2716, 26_314]), oneScale([541, 2716]))(0)
    expect([541, 2716, 26_314].map(value)).toEqual(['541 ms', '2,716 ms', '26.3 s'])
  })

  it('leaves other units alone', () => {
    const column = {
      value: () => '1,234.5 MB',
      spread: () => ({ value: '1,234.5 MB', range: null }),
      unit: 'MB' as const,
    }
    expect(shownColumns(() => column, oneScale([1234.5]), 'MB')(0).value(1234.5)).toBe('1,234.5 MB')
  })

  it('prints seconds at every scale of a chart as soon as one scale needs them', () => {
    const tooLong = shownOf(
      chartOf([single(13), single(7319), single(21_729)], [single(6), single(6), single(6)]),
    )
    expect([tooLong(0).value(13), tooLong(1).value(7319), tooLong(2).value(21_729)]).toEqual([
      '13 ms',
      '7.3 s',
      '21.7 s',
    ])
    const allInSeconds = shownOf(chartOf([single(2716), single(9029)], [single(541), single(8075)]))
    expect([allInSeconds(0).value(2716), allInSeconds(1).value(9029)]).toEqual(['2.7 s', '9.0 s'])
  })

  it('prints a value in seconds with its runs when only the highest run is too long in ms', () => {
    const { spread } = shownOf(chartOf([{ median: 9500, min: 8100, max: 12_300 }], [single(6)]))(0)
    expect(spread(9500, 8100, 12_300)).toEqual({ value: '9.5 s', range: '8.1–12.3 s' })
  })

  it('prints the runs in the unit of their values', () => {
    const redux: Spread[] = [
      { median: 13, min: 7, max: 575 },
      { median: 7319, min: 5774, max: 7834 },
      { median: 905, min: 850, max: 1213 },
      { median: 21_729, min: 21_712, max: 21_741 },
      { median: 21_729, min: 21_729, max: 21_729 },
    ]
    const shown = shownOf(
      chartOf(
        redux,
        redux.map(() => single(6)),
      ),
    )
    expect(
      redux.map(({ median, min, max }, index) => shown(index).spread(median, min, max)),
    ).toEqual([
      { value: '13 ms', range: '7–575 ms' },
      { value: '7.3 s', range: '5.8–7.8 s' },
      { value: '905 ms', range: '850 ms–1.2 s' },
      { value: '21.7 s', range: '21.71–21.74 s' },
      { value: '21.7 s', range: null },
    ])
  })
})
