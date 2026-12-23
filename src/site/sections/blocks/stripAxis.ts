import type { ColumnUnit } from '../../format/alignedFormat.ts'
import { withColumnUnit } from '../../format/alignedFormat.ts'
import type { StripGuide } from './dotStrip.ts'

export type StripAxis = {
  startText: string
  endText: string
  guides: readonly StripGuide[]
  shareOf: (value: number) => number
}

export type DoublingAxis = StripAxis & { factorPerGuide: number; factorText: string }

const mostGuides = 7

const leastDoublingSteps = 2

const smallNumberFormat = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 3 })

const numberFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 })

function axisNumberText(value: number) {
  return (value < 1 ? smallNumberFormat : numberFormat).format(value)
}

function clampShare(share: number) {
  return Math.min(1, Math.max(0, share))
}

function guidesOf(
  values: readonly number[],
  shareOf: (value: number) => number,
  unit: ColumnUnit,
): StripGuide[] {
  return values.map((value, index) => {
    const number = axisNumberText(value)
    return {
      share: shareOf(value),
      lines: [index === values.length - 1 ? withColumnUnit(number, unit) : number],
    }
  })
}

function positivesOf(values: readonly number[]) {
  return values.filter((value) => value > 0 && Number.isFinite(value))
}

export function doublingAxisOf(values: readonly number[], unit: ColumnUnit): DoublingAxis {
  const positive = positivesOf(values)
  const lowest = positive.length === 0 ? 0 : Math.floor(Math.log2(Math.min(...positive)))
  const reached = positive.length === 0 ? 1 : Math.ceil(Math.log2(Math.max(...positive)))
  const step = Math.max(1, Math.ceil((reached - lowest) / (mostGuides + 1)))
  const highest = lowest + step * Math.max(leastDoublingSteps, Math.ceil((reached - lowest) / step))
  const shareOf = (value: number) =>
    value > 0 ? clampShare((Math.log2(value) - lowest) / (highest - lowest)) : 0
  const guideValues = Array.from(
    { length: (highest - lowest) / step - 1 },
    (_, index) => 2 ** (lowest + step * (index + 1)),
  )
  return {
    startText: axisNumberText(2 ** lowest),
    endText: withColumnUnit(axisNumberText(2 ** highest), unit),
    guides: guidesOf(guideValues, shareOf, unit),
    shareOf,
    factorPerGuide: 2 ** step,
    factorText: `×${axisNumberText(2 ** step)}`,
  }
}

const mostLinearSteps = 5

const stepLadder = [1, 2, 5, 10] as const

function cleanNumber(value: number) {
  return Number(value.toPrecision(12))
}

function linearStepFor(top: number) {
  const leastStep = top / mostLinearSteps
  const power = 10 ** Math.floor(Math.log10(leastStep))
  const step = stepLadder.find((candidate) => cleanNumber(candidate * power) >= leastStep) ?? 10
  return cleanNumber(step * power)
}

export function linearAxisOf(values: readonly number[], unit: ColumnUnit): StripAxis {
  const top = Math.max(0, ...positivesOf(values))
  const step = top === 0 ? 1 : linearStepFor(top)
  const stepCount = Math.max(1, Math.ceil(cleanNumber(top / step)))
  const max = cleanNumber(step * stepCount)
  const shareOf = (value: number) => clampShare(value / max)
  const guideValues = Array.from({ length: stepCount - 1 }, (_, index) =>
    cleanNumber(step * (index + 1)),
  )
  return {
    startText: axisNumberText(0),
    endText: withColumnUnit(axisNumberText(max), unit),
    guides: guidesOf(guideValues, shareOf, unit),
    shareOf,
  }
}

export function stripAxisText({ startText, endText, guides }: StripAxis) {
  const numbers = guides.map(({ lines }) => (lines[0] ?? '').replace(/\D+$/, ''))
  return [startText, ...numbers, endText].join(' ┊ ')
}
