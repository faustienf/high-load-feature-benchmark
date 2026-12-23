import { describe, expect, it } from 'vitest'
import { alignedFormatter } from '../format/alignedFormat.ts'
import { shownValueText } from './shownValueText.ts'

function printed(values: readonly number[], shown = values) {
  const text = shownValueText(alignedFormatter(values, 'ms'), shown, 'ms')
  return shown.map(text)
}

describe('shownValueText', () => {
  it('prints seconds for a whole row as soon as one value is too long in ms', () => {
    expect(printed([421, 8075, 9029, 26_314])).toEqual(['421 ms', '8.1 s', '9.0 s', '26.3 s'])
  })

  it('keeps the readout format while every shown value fits', () => {
    expect(printed([541, 2716])).toEqual(['541 ms', '2,716 ms'])
    expect(printed([541, 26_314], [541])).toEqual(['541 ms'])
  })

  it('prints a longer value of a row that fits in seconds, and only that value', () => {
    const text = shownValueText(alignedFormatter([541, 2716, 26_314], 'ms'), [541, 2716], 'ms')
    expect([541, 2716, 26_314].map(text)).toEqual(['541 ms', '2,716 ms', '26.3 s'])
  })

  it('leaves other units alone', () => {
    const text = shownValueText(() => '1,234.5 MB', [1234.5], 'MB')
    expect(text(1234.5)).toBe('1,234.5 MB')
  })
})
