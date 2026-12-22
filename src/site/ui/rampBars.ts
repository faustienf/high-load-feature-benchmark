const risingBars = '▁▂▃▄▅▆▇█'

const fallingBars = [...risingBars].reverse().join('')

export function rampBars(startRate: number, endRate: number) {
  if (startRate === endRate) return null
  return startRate < endRate ? risingBars : fallingBars
}
