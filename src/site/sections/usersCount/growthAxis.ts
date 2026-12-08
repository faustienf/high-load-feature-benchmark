import { niceCeiling } from '../../charts/axisRange.ts'
import { fixedNumber } from '../../format/alignedFormat.ts'

export type GrowthAxis = {
  min: number
  max: number
  ticks: readonly number[]
}

const mostTickDigits = 3

const roundingTolerance = 1e-9

const emptyAxis: GrowthAxis = { min: 0, max: 1, ticks: [0, 0.5, 1] }

export function growthAxisOf(values: readonly number[]): GrowthAxis {
  const finite = values.filter(Number.isFinite)
  const low = Math.min(0, ...finite)
  const high = Math.max(0, ...finite)
  if (low === 0 && high === 0) return emptyAxis
  if (low === 0) {
    const max = niceCeiling(high)
    return { min: 0, max, ticks: [0, max / 2, max] }
  }
  if (high === 0) {
    const min = -niceCeiling(-low)
    return { min, max: 0, ticks: [min, min / 2, 0] }
  }
  const reach = niceCeiling(Math.max(-low, high))
  return { min: -reach, max: reach, ticks: [-reach, 0, reach] }
}

export function positionOn({ min, max }: GrowthAxis, value: number) {
  const share = (value - min) / (max - min)
  return Math.min(Math.max(share, 0), 1) * 100
}

function isWholeAt(value: number, digits: number) {
  const scaled = value * 10 ** digits
  return Math.abs(scaled - Math.round(scaled)) < roundingTolerance * Math.max(1, Math.abs(scaled))
}

function tickDigitsOf(ticks: readonly number[]) {
  for (let digits = 0; digits < mostTickDigits; digits += 1) {
    if (ticks.every((tick) => isWholeAt(tick, digits))) return digits
  }
  return mostTickDigits
}

export function tickLabelsOf(axis: GrowthAxis, unit: string) {
  const digits = tickDigitsOf(axis.ticks)
  const last = axis.ticks.length - 1
  return axis.ticks.map((tick, index) => {
    const number = tick === 0 ? '0' : fixedNumber(tick, digits, { isSigned: true })
    return index === last ? `${number} ${unit}` : number
  })
}
